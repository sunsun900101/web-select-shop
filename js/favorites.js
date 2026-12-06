(() => {
    "use strict";
    const shop = window.yohakuCommerce;
    function render() {
        const list = document.querySelector("#favorite-list"), empty = document.querySelector("#favorite-empty");
        if (list) {
            list.replaceChildren(); list.hidden = !shop.favorites.length;
            empty.hidden = shop.favorites.length > 0;
            empty.textContent = shop.error || (shop.userId ? "You haven't saved any items yet." : "Please sign in to view your favorites.");
            for (const p of shop.favorites) {
                const li = document.createElement("li"), card = document.createElement("article"); card.className = "favorite-card";
                const img = document.createElement("img"); img.className = "favorite-card-img"; img.src = p.image; img.alt = p.name;
                const info = document.createElement("div"); info.className = "favorite-card-info";
                const title = document.createElement("h3"); title.className = "favorite-card-name"; title.textContent = p.name;
                const price = document.createElement("p"); price.className = "favorite-card-price"; price.textContent = shop.formatPrice(p.price);
                const button = document.createElement("button"); button.type = "button"; button.className = "favorite-btn";
                button.dataset.productId = p.id; button.dataset.productName = p.name;
                const icon = document.createElement("i"); icon.setAttribute("aria-hidden", "true"); button.append(icon);
                info.append(title, price); card.append(img, info, button); li.append(card); list.append(li);
            }
        }
        document.querySelectorAll(".favorite-btn").forEach(button => {
            const selected = shop.favorites.some(p => p.id === button.dataset.productId);
            button.disabled = shop.busy;
            button.classList.toggle("is-favorite", selected);
            button.setAttribute("aria-pressed", String(selected));
            button.setAttribute("aria-label", `${selected ? "取消收藏" : "加入收藏"}：${button.dataset.productName}`);
            const icon = button.querySelector("i");
            if (icon) icon.className = `bi ${selected ? "bi-heart-fill" : "bi-heart"}`;
        });
    }
    document.addEventListener("click", async event => {
        const button = event.target.closest?.(".favorite-btn");
        if (!button || button.disabled) return;
        event.preventDefault();
        const selected = shop.favorites.some(p => p.id === button.dataset.productId);
        await shop.mutate("favorites", button.dataset.productId, selected ? "remove" : "add");
    });
    window.addEventListener("yohaku:commerce", render);
    render();
})();
