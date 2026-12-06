// ==================================
// YOHAKU GOOGLE LOGIN & MEMBER AUTH
// ==================================

(() => {

    "use strict";


    // ==================================
    // SUPABASE CLIENT
    // ==================================

    const supabase = window.yohakuSupabase;

    if (!supabase) {
        console.error("Supabase 尚未初始化，請檢查 supabaseClient.js");
        return;
    }

    const PENDING_REDIRECT_KEY = "yohaku:pending-redirect";


    // ==================================
    // MEMBER PAGE URL
    // ==================================

    function getMemberURL(hash = "") {

        const url = new URL(
            "member.html",
            window.location.href
        );

        if (hash) {
            url.hash = hash;
        }

        return url;

    }


    function isCurrentMemberPage() {

        const memberURL = getMemberURL();

        return (
            window.location.origin === memberURL.origin &&
            window.location.pathname === memberURL.pathname
        );

    }


    // ==================================
    // WAIT FOR MEMBER MODAL
    // ==================================

    function waitForMemberModal(timeout = 5000) {

        const existingModal = document.querySelector("#memberModal");

        if (existingModal) {
            return Promise.resolve(existingModal);
        }

        return new Promise((resolve, reject) => {

            let timer;

            const observer = new MutationObserver(() => {

                const modal = document.querySelector("#memberModal");

                if (modal) {

                    observer.disconnect();

                    window.clearTimeout(timer);

                    resolve(modal);

                }

            });


            observer.observe(document.body, {
                childList: true,
                subtree: true
            });


            timer = window.setTimeout(() => {

                observer.disconnect();

                reject(
                    new Error("登入視窗載入逾時，請重新整理頁面。")
                );

            }, timeout);

        });

    }


    // ==================================
    // OPEN MEMBER MODAL
    // ==================================

    async function openMemberModal() {

        const modalElement = await waitForMemberModal();

        if (!window.bootstrap?.Modal) {
            throw new Error("Bootstrap Modal 尚未載入。");
        }

        const modal = window.bootstrap.Modal.getOrCreateInstance(
            modalElement
        );

        modal.show();

    }


    // ==================================
    // SHOW MEMBER TAB
    // ==================================

    function showMemberTab(targetHash) {

        const tabButton = document.querySelector(
            `[data-bs-toggle="tab"][data-bs-target="${targetHash}"]`
        );

        if (!tabButton) {
            throw new Error(`找不到會員分頁：${targetHash}`);
        }

        if (!window.bootstrap?.Tab) {
            throw new Error("Bootstrap Tab 尚未載入。");
        }


        // 實際切換 Bootstrap Tab
        window.bootstrap.Tab.getOrCreateInstance(
            tabButton
        ).show();


        // 更新網址，不重新載入頁面
        const targetURL = new URL(window.location.href);

        targetURL.hash = targetHash;

        window.history.replaceState(
            null,
            "",
            targetURL.href
        );

    }


    // ==================================
    // UPDATE MEMBER UI
    // ==================================

    function updateMemberUI(user) {

        const memberName = document.querySelector("#member-name");
        const memberEmail = document.querySelector("#member-email");
        const memberAvatar = document.querySelector("#member-avatar");
        const signoutButton = document.querySelector(".signout-btn");


        // ==================================
        // UPDATE SIGN IN / SIGN OUT BUTTON
        // ==================================

        if (signoutButton) {

            signoutButton.hidden = false;

            if (user) {

                signoutButton.textContent = "- Sign out";

                signoutButton.dataset.authAction = "signout";

                signoutButton.setAttribute(
                    "aria-label",
                    "會員登出"
                );

            } else {

                signoutButton.textContent = "- Sign in";

                signoutButton.dataset.authAction = "signin";

                signoutButton.setAttribute(
                    "aria-label",
                    "會員登入"
                );

            }

        }


        // ==================================
        // NOT LOGGED IN
        // ==================================

        if (!user) {

            if (memberName) {
                memberName.textContent = "Guest Member";
            }

            if (memberEmail) {
                memberEmail.textContent = "尚未登入";
            }

            if (memberAvatar) {

                memberAvatar.hidden = true;

                memberAvatar.removeAttribute("src");

            }

            console.log("目前為訪客狀態");

            return;

        }


        // ==================================
        // GOOGLE USER DATA
        // ==================================

        const metadata = user.user_metadata || {};

        const userName =
            metadata.full_name ||
            metadata.name ||
            metadata.user_name ||
            "Member";

        const userEmail = user.email || "";

        const userAvatar =
            metadata.avatar_url ||
            metadata.picture ||
            "";


        // NAME
        if (memberName) {
            memberName.textContent = userName;
        }


        // EMAIL
        if (memberEmail) {
            memberEmail.textContent = userEmail;
        }


        // AVATAR
        if (memberAvatar) {

            if (userAvatar) {

                memberAvatar.src = userAvatar;

                memberAvatar.alt = `${userName} 的會員頭像`;

                memberAvatar.hidden = false;

                memberAvatar.onerror = () => {

                    memberAvatar.hidden = true;

                    memberAvatar.removeAttribute("src");

                };

            } else {

                memberAvatar.hidden = true;

                memberAvatar.removeAttribute("src");

            }

        }


        // DEBUG
        console.log("========== 會員登入資訊 ==========");
        console.log("登入狀態：已登入");
        console.log("使用者名稱：", userName);
        console.log("Email：", userEmail);
        console.log("頭像：", userAvatar);
        console.log("Supabase User ID：", user.id);
        console.log("==================================");

    }



    // ==================================
    // MEMBER NAVIGATION
    // ==================================

    async function handleMemberClick(button) {

        if (button.disabled) return;

        button.disabled = true;

        try {

            const { data, error } = await supabase.auth.getSession();

            if (error) throw error;


            // 同步目前登入狀態
            updateMemberUI(data.session?.user || null);


            // 已登入
            if (data.session?.user) {

                if (isCurrentMemberPage()) {

                    showMemberTab("#member-account");

                } else {

                    window.location.assign(
                        getMemberURL().href
                    );

                }

                return;

            }


            // 未登入：開啟登入視窗
            await openMemberModal();


        } catch (error) {

            console.error("會員導覽失敗：", error);

            alert("目前無法確認會員登入狀態，請稍後再試。");

        } finally {

            button.disabled = false;

        }

    }



    // ==================================
    // CART NAVIGATION
    // ==================================

    async function handleCartClick(button) {

        if (button.dataset.processing === "true") return;

        button.dataset.processing = "true";

        try {

            const { data, error } = await supabase.auth.getSession();

            if (error) throw error;


            // 同步目前登入狀態
            updateMemberUI(data.session?.user || null);


            // 已登入
            if (data.session?.user) {

                if (isCurrentMemberPage()) {

                    showMemberTab("#member-cart");

                } else {

                    window.location.assign(
                        getMemberURL("#member-cart").href
                    );

                }

                return;

            }


            // 未登入：儲存登入後目標
            const targetURL = getMemberURL("#member-cart");

            sessionStorage.setItem(
                PENDING_REDIRECT_KEY,
                targetURL.href
            );


            // 開啟登入視窗
            await openMemberModal();


        } catch (error) {

            console.error("購物車導覽失敗：", error);

            sessionStorage.removeItem(PENDING_REDIRECT_KEY);

            alert("目前無法確認會員登入狀態，請稍後再試。");

        } finally {

            delete button.dataset.processing;

        }

    }



    // ==================================
    // GOOGLE LOGIN
    // ==================================

    async function handleGoogleLogin(button) {

        if (button.disabled) return;

        button.disabled = true;

        let pendingRedirect = null;

        let redirectTo = window.location.href;


        try {

            // 取得登入後的導向網址
            pendingRedirect = sessionStorage.getItem(
                PENDING_REDIRECT_KEY
            );


            if (pendingRedirect) {

                const targetURL = new URL(
                    pendingRedirect,
                    window.location.origin
                );


                // 只接受同來源的會員頁
                if (
                    targetURL.origin === window.location.origin &&
                    targetURL.pathname.endsWith("/member.html")
                ) {

                    redirectTo = targetURL.href;

                }

            }


            // 清除暫存導向
            sessionStorage.removeItem(PENDING_REDIRECT_KEY);


            // 執行 Google OAuth
            const { error } = await supabase.auth.signInWithOAuth({

                provider: "google",

                options: {
                    redirectTo: redirectTo
                }

            });

            if (error) throw error;


        } catch (error) {

            // 登入失敗時還原原本導向
            if (pendingRedirect) {

                sessionStorage.setItem(
                    PENDING_REDIRECT_KEY,
                    pendingRedirect
                );

            }

            console.error("Google 登入失敗：", error);

            button.disabled = false;

            alert("登入失敗，請稍後再試。");

        }

    }



    // ==================================
    // MEMBER SIGN IN / SIGN OUT
    // ==================================

    async function handleMemberAuthButton(button) {

        if (button.disabled) return;

        button.disabled = true;

        try {

            // 優先依照按鈕目前的操作狀態判斷
            let action = button.dataset.authAction;


            // 如果沒有操作狀態，才重新讀取 Supabase Session
            if (
                action !== "signin" &&
                action !== "signout"
            ) {

                const { data, error } = await supabase.auth.getSession();

                if (error) throw error;

                action = data.session?.user
                    ? "signout"
                    : "signin";

            }


            // ==================================
            // SIGN IN
            // ==================================

            if (action === "signin") {

                // 直接開啟 Google 登入視窗
                await openMemberModal();

                return;

            }


            // ==================================
            // SIGN OUT
            // ==================================

            if (action === "signout") {

                console.log("開始登出目前瀏覽器的會員工作階段...");


                // 只登出目前瀏覽器
                // 避免 global 登出失敗時保留目前的登入狀態
                const { error: signOutError } =
                    await supabase.auth.signOut({
                        scope: "local"
                    });


                // 再次確認目前瀏覽器是否仍有 Session
                const {
                    data: sessionData,
                    error: sessionError
                } = await supabase.auth.getSession();

                if (sessionError) {
                    throw sessionError;
                }


                // 已成功清除目前瀏覽器的 Session
                if (!sessionData.session) {

                    // 確保會員畫面切換成訪客狀態
                    updateMemberUI(null);

                    console.log("目前瀏覽器已成功登出。");


                    // local 登出時，即使伺服器端撤銷 Refresh Token 失敗，
                    // 目前瀏覽器仍已登出。
                    if (signOutError) {

                        console.warn(
                            "本機 Session 已清除，但伺服器端撤銷工作階段時發生錯誤：",
                            signOutError
                        );

                    }

                    return;

                }


                // Session 仍存在，代表登出未成功
                if (signOutError) {
                    throw signOutError;
                }

                throw new Error(
                    "登出後仍偵測到有效的會員 Session。"
                );

            }

        } catch (error) {

            console.error("會員登入／登出失敗：", error);

            alert("目前無法完成會員操作，請稍後再試。");

        } finally {

            button.disabled = false;

        }

    }



    // ==================================
    // ACTIVATE TAB FROM URL HASH
    // ==================================

    function activateMemberTabFromHash() {

        if (!isCurrentMemberPage()) return;

        const targetHash = window.location.hash;

        const validHashes = [
            "#member-account",
            "#member-favorite",
            "#member-cart"
        ];

        if (!validHashes.includes(targetHash)) {
            return;
        }

        try {

            showMemberTab(targetHash);

        } catch (error) {

            console.error("會員分頁切換失敗：", error);

        }

    }



    // ==================================
    // GLOBAL CLICK LISTENER
    // ==================================

    document.addEventListener("click", async (event) => {

        if (!(event.target instanceof Element)) return;


        // MEMBER
        const memberButton = event.target.closest(".member-trigger");

        if (memberButton) {

            event.preventDefault();

            await handleMemberClick(memberButton);

            return;

        }


        // CART
        const cartButton = event.target.closest(".cart-trigger");

        if (cartButton) {

            event.preventDefault();

            await handleCartClick(cartButton);

            return;

        }


        // GOOGLE LOGIN
        const googleButton = event.target.closest(".google-login-btn");

        if (googleButton) {

            event.preventDefault();

            await handleGoogleLogin(googleButton);

            return;

        }


        // MEMBER SIGN IN / SIGN OUT
        const authButton = event.target.closest(".signout-btn");

        if (authButton) {

            event.preventDefault();

            await handleMemberAuthButton(authButton);

        }

    });



    // ==================================
    // CLEAR PENDING REDIRECT WHEN MODAL CLOSES
    // ==================================

    document.addEventListener("hidden.bs.modal", (event) => {

        if (event.target?.id === "memberModal") {

            sessionStorage.removeItem(PENDING_REDIRECT_KEY);

        }

    });



    // ==================================
    // AUTH STATE
    // ==================================

    supabase.auth.onAuthStateChange((event, session) => {

        console.log("Supabase Auth Event:", event);


        // SIGNED OUT
        if (event === "SIGNED_OUT") {

            updateMemberUI(null);

            console.log("會員已登出");

            return;

        }


        // INITIAL SESSION / SIGNED IN / TOKEN UPDATED
        if (
            event === "INITIAL_SESSION" ||
            event === "SIGNED_IN" ||
            event === "USER_UPDATED" ||
            event === "TOKEN_REFRESHED"
        ) {

            updateMemberUI(session?.user || null);

        }

    });



    // ==================================
    // INITIALIZE MEMBER TAB
    // ==================================

    activateMemberTabFromHash();


    // 支援瀏覽器上一頁／下一頁
    window.addEventListener(
        "hashchange",
        activateMemberTabFromHash
    );


})();