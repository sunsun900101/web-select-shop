(() => {
    "use strict";
    const shop = window.yohakuCommerce;
    const auth = window.yohakuAuth;
    const $ = id => document.getElementById(id);
    const form = $("checkout-form");
    const submit = $("checkout-submit");
    let owner = null;
    let completion = null;
    function resetFields() {
        form.reset();
        form.querySelectorAll("input:not([type=radio]), textarea").forEach(field => { field.value = ""; });
    }
    function clear() {
        completion = null;
        resetFields();
        $("checkout-success").hidden = true;
        $("checkout-success-reference").textContent = "";
        $("checkout-success-total").textContent = "";
        $("checkout-status").textContent = "";
    }
    function render() {
        const user = auth.user;
        if (owner !== (user?.id || null)) { clear(); owner = user?.id || null; }
        $("checkout-loading").hidden = true;
        $("checkout-guest").hidden = Boolean(user);
        form.hidden = !user || Boolean(completion);
        $("checkout-success").hidden = !user || !completion;
        $("checkout-success-reference").textContent = completion?.reference || "";
        $("checkout-success-total").textContent = completion?.total || "";
        const list = $("checkout-list"); list.replaceChildren();
        const rows = user ? shop.cart : [];
        $("checkout-empty").hidden = rows.length > 0;
        $("checkout-item-count").textContent = `${rows.reduce((n, p) => n + p.quantity, 0)} items`;
        const total = shop.formatPrice(rows.reduce((n, p) => n + p.price * p.quantity, 0));
        $("checkout-subtotal").textContent = total;
        $("checkout-shipping").textContent = shop.formatPrice(0);
        $("checkout-total").textContent = total;
        // Only the local demo can complete; payment and real orders remain unavailable.
        submit.disabled = !user || shop.userId !== user.id || shop.remote || shop.busy || Boolean(shop.error) || !rows.length || Boolean(completion);
        submit.querySelector("span").textContent = shop.remote ? "付款未開放" : "Confirm demo checkout";
        $("checkout-status").textContent = shop.error || "此為展示結帳，請使用測試收件資料；不會付款或建立真實訂單。";
        for (const p of rows) {
            const li = document.createElement("li"); li.className = "checkout-product";
            const img = document.createElement("img"); img.className = "checkout-product-image"; img.src = p.image; img.alt = p.name;
            const info = document.createElement("div"); info.className = "checkout-product-info";
            const name = document.createElement("p"); name.className = "checkout-product-name"; name.textContent = p.name;
            const qty = document.createElement("span"); qty.className = "checkout-product-quantity"; qty.textContent = `Qty. ${p.quantity}`;
            const price = document.createElement("strong"); price.className = "checkout-product-subtotal"; price.textContent = shop.formatPrice(p.price * p.quantity);
            info.append(name, qty); li.append(img, info, price); list.append(li);
        }
    }
    form.addEventListener("submit", event => {
        event.preventDefault();
        const user = auth.user;
        if (!user || shop.userId !== user.id || shop.remote || shop.busy || shop.error || completion) return;
        if (!form.reportValidity()) return;
        const items = shop.completeDemoCheckout(user.id);
        if (!items?.length) { render(); return; }
        completion = {
            reference: `DEMO-${Date.now().toString(36).toUpperCase()}`,
            total: shop.formatPrice(items.reduce((sum, product) => sum + product.price * product.quantity, 0))
        };
        resetFields();
        render();
        $("checkout-success-title").focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    });
    window.addEventListener("yohaku:auth", event => { if (event.detail.changed) clear(); render(); });
    window.addEventListener("yohaku:commerce", render);
    window.addEventListener("pagehide", clear);
    render();
})();
