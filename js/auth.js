(() => {
    "use strict";
    const client = window.yohakuSupabase;
    const pendingKey = "yohaku:pending-redirect";
    const memberURL = new URL("member.html", location.href);
    const validTabs = ["#member-account", "#member-favorite", "#member-cart"];
    let user = null;
    let revision = 0;
    let signingOut = false;

    // Remove legacy persistent shopping data without touching other applications.
    function clearLegacyStorage() {
        try {
            Object.keys(localStorage).filter(key => /^yohaku:(cart|favorites)(:|$)/.test(key))
                .forEach(key => localStorage.removeItem(key));
        } catch { /* Storage can be disabled by the browser. */ }
    }
    function clearPrivateUI() {
        const form = document.querySelector("#checkout-form");
        form?.reset();
        form?.querySelectorAll("input:not([type=radio]):not([type=checkbox]), textarea")
            .forEach(field => { field.value = ""; });
        document.querySelectorAll("#cart-list, #favorite-list, #checkout-list")
            .forEach(list => list.replaceChildren());
        for (const id of ["checkout-success-reference", "checkout-success-total", "checkout-status"]) {
            const element = document.getElementById(id);
            if (element) element.textContent = "";
        }
        clearLegacyStorage();
    }
    function updateUI() {
        const name = document.querySelector("#member-name");
        const email = document.querySelector("#member-email");
        const avatar = document.querySelector("#member-avatar");
        const meta = user?.user_metadata || {};
        if (name) name.textContent = user ? (meta.full_name || meta.name || "Member") : "Guest Member";
        if (email) email.textContent = user?.email || "尚未登入";
        if (avatar) {
            avatar.hidden = true;
            avatar.removeAttribute("src");
            avatar.alt = "會員頭像";
            // Google avatars only; metadata is user-editable and is not trusted authorization data.
            try {
                const url = new URL(meta.avatar_url || meta.picture);
                if (user && url.protocol === "https:" && /(^|\.)googleusercontent\.com$/.test(url.hostname)) {
                    avatar.src = url.href;
                    avatar.referrerPolicy = "no-referrer";
                    avatar.hidden = false;
                    avatar.onerror = () => { avatar.hidden = true; avatar.removeAttribute("src"); };
                }
            } catch { /* No usable avatar. */ }
        }
        document.querySelectorAll(".signout-btn").forEach(button => {
            button.textContent = user ? "- Sign out" : "- Sign in";
            button.dataset.authAction = user ? "signout" : "signin";
            button.setAttribute("aria-label", user ? "會員登出" : "會員登入");
        });
    }
    function applyUser(next, force = false) {
        const changed = user?.id !== next?.id;
        if (changed || force) {
            revision++;
            clearPrivateUI();
        }
        user = next;
        updateUI();
        window.dispatchEvent(new CustomEvent("yohaku:auth", { detail: { user, revision, changed: changed || force } }));
    }
    function showTab(hash) {
        if (!validTabs.includes(hash)) return;
        const button = document.querySelector(`[data-bs-target="${hash}"]`);
        if (button && window.bootstrap) window.bootstrap.Tab.getOrCreateInstance(button).show();
    }
    async function openLogin() {
        await window.yohakuComponentsReady;
        const element = document.querySelector("#memberModal");
        if (!element || !window.bootstrap) throw new Error("登入視窗尚未載入，請重新整理。");
        window.bootstrap.Modal.getOrCreateInstance(element).show();
    }
    window.yohakuAuth = {
        get user() { return user; },
        get revision() { return revision; },
        openLogin
    };
    clearLegacyStorage();
    updateUI();
    if (client) {
        // Never await another Supabase call inside this synchronous auth callback.
        client.auth.onAuthStateChange((event, session) => {
            applyUser(signingOut ? null : session?.user || null, event === "SIGNED_OUT");
            if (event === "SIGNED_OUT") {
                sessionStorage.removeItem(pendingKey);
                window.dispatchEvent(new Event("yohaku:logout"));
            }
            if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
                const url = new URL(location.href);
                for (const key of ["code", "error", "error_code", "error_description"]) url.searchParams.delete(key);
                history.replaceState(null, "", url.href);
                const target = sessionStorage.getItem(pendingKey);
                if (user && validTabs.includes(target) && location.pathname === memberURL.pathname) {
                    sessionStorage.removeItem(pendingKey);
                    location.hash = target;
                    showTab(target);
                }
            }
        });
    }
    document.addEventListener("yohaku:components-ready", updateUI);
    document.addEventListener("click", async event => {
        const button = event.target.closest?.(".member-trigger, .cart-trigger, .google-login-btn, .signout-btn");
        if (!button) return;
        event.preventDefault();
        if (button.dataset.processing) return;
        button.dataset.processing = "true";
        button.disabled = true;
        try {
            if (!client) throw new Error("會員服務暫時無法使用。");
            if (button.matches(".google-login-btn")) {
                const { error } = await client.auth.signInWithOAuth({ provider: "google", options: {
                    redirectTo: memberURL.href,
                    queryParams: { prompt: "select_account" }
                } });
                if (error) throw error;
            } else if (button.matches(".signout-btn") && user) {
                signingOut = true;
                window.dispatchEvent(new Event("yohaku:logout"));
                applyUser(null, true); // Clear data immediately, including in-flight view results.
                sessionStorage.removeItem(pendingKey);
                const { error } = await client.auth.signOut({ scope: "local" });
                if (error) throw error;
            } else {
                const before = revision;
                const { data, error } = await client.auth.getSession();
                if (before !== revision) return;
                if (error) throw error;
                applyUser(data.session?.user || null);
                const hash = button.matches(".cart-trigger") ? "#member-cart" : "#member-account";
                if (!user) {
                    sessionStorage.setItem(pendingKey, hash);
                    await openLogin();
                } else if (location.pathname === memberURL.pathname) {
                    location.hash = hash;
                    showTab(hash);
                } else {
                    memberURL.hash = hash;
                    location.assign(memberURL.href);
                    memberURL.hash = "";
                }
            }
        } catch {
            alert(signingOut ? "登出未完成，畫面資料已清除。請重新整理後再次登出。" : "會員操作暫時無法完成，請稍後再試。");
        } finally {
            signingOut = false;
            button.disabled = false;
            delete button.dataset.processing;
        }
    });
    window.addEventListener("pagehide", () => applyUser(null, true));
    window.addEventListener("pageshow", async event => {
        if (!event.persisted || !client) return;
        const before = revision;
        try {
            const { data, error } = await client.auth.getSession();
            if (before === revision) applyUser(error ? null : data.session?.user || null, true);
        } catch { if (before === revision) applyUser(null, true); }
    });
    window.addEventListener("hashchange", () => showTab(location.hash));
    showTab(location.hash);
})();
