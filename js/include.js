(() => {
    "use strict";
    const root = new URL("../", document.currentScript.src);
    window.yohakuComponentsReady = Promise.all(Array.from(document.querySelectorAll("[data-include]"), async element => {
        const url = new URL(element.dataset.include, root);
        if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname + "components/")) return;
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error("Unavailable");
            element.innerHTML = await response.text();
            element.querySelectorAll("nav a[href]").forEach(link => {
                if (new URL(link.href).pathname === location.pathname && !link.hash) link.setAttribute("aria-current", "page");
            });
        } catch { element.textContent = "導覽載入失敗，請重新整理頁面。"; }
    })).then(() => { document.dispatchEvent(new Event("yohaku:components-ready")); });
})();
