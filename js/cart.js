(() => {
    "use strict";
    const shop = window.yohakuCommerce;
    function actionButton(action, product, icon, label) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "cart-action-btn";
        button.dataset.cartAction = action;
        button.dataset.productId = product.id;
        button.setAttribute("aria-label", `${label} ${product.name}`);
        button.disabled = shop.busy || (action === "decrease" && product.quantity <= 1) || (action === "increase" && product.quantity >= 99);
        const glyph = document.createElement("i");
        glyph.className = `bi ${icon}`; glyph.setAttribute("aria-hidden", "true"); button.append(glyph);
        return button;
    }
    function render() {
        const cartIds = new Set(shop.cart.map(product => product.id));
        document.querySelectorAll(".add-cart-btn").forEach(button => {
            const added = cartIds.has(button.dataset.productId);
            button.disabled = shop.busy;
            button.setAttribute("aria-label", `${added ? "已加入購物車，可再次加入" : "加入購物車"}：${button.dataset.productName}`);
            const icon = button.querySelector("i");
            if (icon) {
                icon.classList.toggle("bi-cart", !added);
                icon.classList.toggle("bi-check-lg", added);
            }
        });
        const list = document.querySelector("#cart-list"), empty = document.querySelector("#cart-empty"), total = document.querySelector("#cart-total");
        const status = document.querySelector("#shop-status");
        if (status) status.textContent = shop.error;
        if (!list) return;
        list.replaceChildren();
        empty.textContent = shop.error || (shop.userId ? "Your cart is currently empty." : "Please sign in to view your cart.");
        empty.hidden = shop.cart.length > 0;
        list.hidden = !shop.cart.length;
        total.textContent = shop.formatPrice(shop.cart.reduce((sum, p) => sum + p.price * p.quantity, 0));
        for (const p of shop.cart) {
            const li = document.createElement("li"), article = document.createElement("article");
            article.className = "cart-item";
            const image = document.createElement("img"); image.src = p.image; image.alt = p.name; image.className = "cart-item-img";
            const info = document.createElement("div"); info.className = "cart-item-info";
            const name = document.createElement("h3"); name.className = "cart-item-name"; name.textContent = p.name;
            const price = document.createElement("p"); price.className = "cart-item-price"; price.textContent = shop.formatPrice(p.price);
            const quantity = document.createElement("div"); quantity.className = "cart-quantity";
            const count = document.createElement("span"); count.className = "cart-quantity-value"; count.textContent = p.quantity;
            quantity.append(actionButton("decrease", p, "bi-dash", "減少"), count, actionButton("increase", p, "bi-plus", "增加"));
            const subtotal = document.createElement("p"); subtotal.className = "cart-item-subtotal"; subtotal.textContent = shop.formatPrice(p.price * p.quantity);
            info.append(name, price, quantity, subtotal);
            const remove = actionButton("remove", p, "bi-trash", "移除"); remove.classList.add("cart-remove-btn");
            article.append(image, info, remove); li.append(article); list.append(li);
        }
    }
    document.addEventListener("click", async event => {
        const button = event.target.closest?.(".add-cart-btn, [data-cart-action]");
        if (!button || button.disabled) return;
        event.preventDefault();
        await shop.mutate("cart", button.dataset.productId, button.dataset.cartAction || "increase");
    });
    window.addEventListener("yohaku:commerce", render);
    render();
})();
