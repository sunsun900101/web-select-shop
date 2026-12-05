
// ==================================
// FAVORITES SETTINGS
// ==================================

const FAVORITES_KEY = "yohaku:favorites";


// ==================================
// FAVORITES DATA
// ==================================

function getFavorites() {

    try {

        const data = JSON.parse(
            localStorage.getItem(FAVORITES_KEY) || "[]"
        );

        if (!Array.isArray(data)) {
            return [];
        }

        // 驗證資料格式，並排除重複商品
        const validFavorites = [];
        const seenIds = new Set();

        data.forEach(product => {

            const isValid =
                product &&
                typeof product.id === "string" &&
                /^[a-z0-9-]+$/i.test(product.id) &&
                typeof product.name === "string" &&
                Number.isFinite(product.price) &&
                product.price >= 0 &&
                typeof product.image === "string" &&
                product.image.startsWith("images/") &&
                !product.image.includes("..");

            if (isValid && !seenIds.has(product.id)) {
                validFavorites.push(product);
                seenIds.add(product.id);
            }

        });

        return validFavorites;

    } catch (error) {

        console.error("無法讀取收藏資料：", error);
        return [];

    }

}


// ==================================
// SAVE FAVORITES
// ==================================

function saveFavorites(favorites) {

    try {

        localStorage.setItem(
            FAVORITES_KEY,
            JSON.stringify(favorites)
        );

        return true;

    } catch (error) {

        console.error("無法保存收藏資料：", error);
        return false;

    }

}


// ==================================
// GET PRODUCT DATA
// ==================================

function getProductData(button) {

    const product = {
        id: button.dataset.productId,
        name: button.dataset.productName,
        price: Number(button.dataset.productPrice),
        image: button.dataset.productImage
    };

    const isValid =
        product.id &&
        product.name &&
        Number.isFinite(product.price) &&
        product.price >= 0 &&
        product.image?.startsWith("images/") &&
        !product.image.includes("..");

    return isValid ? product : null;

}


// ==================================
// FORMAT PRICE
// ==================================

function formatPrice(price) {

    return `¥ ${price.toLocaleString("en-US")}`;

}


// ==================================
// UPDATE FAVORITE BUTTONS
// ==================================

function updateFavoriteButtons() {

    const favoriteButtons = document.querySelectorAll(".favorite-btn");

    const favorites = getFavorites();

    favoriteButtons.forEach(button => {

        const productId = button.dataset.productId;

        const isFavorite = favorites.some(
            product => product.id === productId
        );

        // 更新按鈕狀態
        button.classList.toggle("is-favorite", isFavorite);

        button.setAttribute(
            "aria-pressed",
            String(isFavorite)
        );

        // 切換 Bootstrap Icon
        const icon = button.querySelector("i");

        if (icon) {

            icon.classList.toggle("bi-heart", !isFavorite);
            icon.classList.toggle("bi-heart-fill", isFavorite);

        }

        // 更新無障礙文字
        button.setAttribute(
            "aria-label",
            `${isFavorite ? "取消收藏" : "加入收藏"}：${button.dataset.productName}`
        );

    });

}


// ==================================
// RENDER MEMBER FAVORITES
// ==================================

function renderFavorites() {

    const favoriteList = document.querySelector("#favorite-list");
    const favoriteEmpty = document.querySelector("#favorite-empty");

    // 只有會員頁需要產生收藏清單
    if (!favoriteList || !favoriteEmpty) {
        return;
    }

    const favorites = getFavorites();

    // 清除舊內容
    favoriteList.replaceChildren();

    // 判斷是否有收藏商品
    const hasFavorites = favorites.length > 0;

    favoriteList.hidden = !hasFavorites;
    favoriteEmpty.hidden = hasFavorites;


    // 產生商品卡片
    favorites.forEach(product => {

        // CARD
        const card = document.createElement("article");
        card.className = "favorite-card";


        // PRODUCT IMAGE
        const image = document.createElement("img");

        image.className = "favorite-card-img";
        image.src = product.image;
        image.alt = product.name;


        // PRODUCT INFO
        const info = document.createElement("div");

        info.className = "favorite-card-info";


        const name = document.createElement("h4");

        name.className = "favorite-card-name";
        name.textContent = product.name;


        const price = document.createElement("p");

        price.className = "favorite-card-price";
        price.textContent = formatPrice(product.price);


        info.append(name, price);


        // REMOVE FAVORITE BUTTON
        const removeButton = document.createElement("button");

        removeButton.type = "button";
        removeButton.className = "favorite-btn";

        removeButton.dataset.productId = product.id;
        removeButton.dataset.productName = product.name;
        removeButton.dataset.productPrice = String(product.price);
        removeButton.dataset.productImage = product.image;

        removeButton.setAttribute("aria-label", `取消收藏：${product.name}`);
        removeButton.setAttribute("aria-pressed", "true");


        const icon = document.createElement("i");

        icon.className = "bi bi-heart-fill";
        icon.setAttribute("aria-hidden", "true");

        removeButton.append(icon);


        // APPEND CARD
        card.append(
            image,
            info,
            removeButton
        );

        favoriteList.append(card);

    });

    // 同步所有愛心狀態
    updateFavoriteButtons();

}


// ==================================
// TOGGLE FAVORITES
// ==================================

document.addEventListener("click", event => {

    const target = event.target;

    if (!(target instanceof Element)) {
        return;
    }

    const button = target.closest(".favorite-btn");

    if (!button) {
        return;
    }

    const product = getProductData(button);

    if (!product) {
        console.error("商品資料不完整：", button);
        return;
    }

    const favorites = getFavorites();

    const isFavorite = favorites.some(
        item => item.id === product.id
    );


    // 加入或取消收藏
    const updatedFavorites = isFavorite

        ? favorites.filter(item => item.id !== product.id)

        : [...favorites, product];


    // 保存資料
    const saved = saveFavorites(updatedFavorites);

    if (!saved) {
        return;
    }


    // 更新商品愛心
    updateFavoriteButtons();

    // 更新會員收藏清單
    renderFavorites();

});


// ==================================
// SYNC BETWEEN BROWSER TABS
// ==================================

window.addEventListener("storage", event => {

    if (
        event.key !== FAVORITES_KEY &&
        event.key !== null
    ) {
        return;
    }

    updateFavoriteButtons();
    renderFavorites();

});


// ==================================
// INITIALIZE
// ==================================

updateFavoriteButtons();
renderFavorites();
