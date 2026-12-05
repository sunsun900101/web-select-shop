// ==================================
// FAVORITES SETTINGS
// ==================================

(() => {

    "use strict";

    const FAVORITES_KEY = "yohaku:favorites";

    const supabase = window.yohakuSupabase;

    if (!supabase) {
        console.error("Supabase 尚未初始化，無法啟用收藏功能。");
        return;
    }


    // ==================================
    // CURRENT MEMBER
    // ==================================

    let currentUser = null;


    function getFavoritesKey() {

        if (!currentUser?.id) {
            return null;
        }

        // 每位會員使用獨立的收藏資料
        return `${FAVORITES_KEY}:${currentUser.id}`;

    }


    // ==================================
    // VALIDATE FAVORITE DATA
    // ==================================

    function isValidProduct(product) {

        return (
            product &&
            typeof product.id === "string" &&
            /^[a-z0-9-]+$/i.test(product.id) &&
            typeof product.name === "string" &&
            Number.isFinite(product.price) &&
            product.price >= 0 &&
            typeof product.image === "string" &&
            product.image.startsWith("images/") &&
            !product.image.includes("..")
        );

    }


    // ==================================
    // GET FAVORITES
    // ==================================

    function getFavorites() {

        const key = getFavoritesKey();

        // 未登入不讀取收藏
        if (!key) {
            return [];
        }

        try {

            const data = JSON.parse(
                localStorage.getItem(key) || "[]"
            );

            if (!Array.isArray(data)) {
                return [];
            }

            // 驗證資料並排除重複商品
            const validFavorites = [];
            const seenIds = new Set();

            data.forEach(product => {

                if (
                    isValidProduct(product) &&
                    !seenIds.has(product.id)
                ) {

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

        const key = getFavoritesKey();

        if (!key || !currentUser) {
            return false;
        }

        try {

            localStorage.setItem(
                key,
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

        return isValidProduct(product) ? product : null;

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

        const favoriteButtons = document.querySelectorAll(
            ".favorite-btn"
        );

        const favorites = getFavorites();

        favoriteButtons.forEach(button => {

            const productId = button.dataset.productId;

            const isFavorite = currentUser && favorites.some(
                product => product.id === productId
            );

            // 更新愛心狀態
            button.classList.toggle(
                "is-favorite",
                Boolean(isFavorite)
            );

            button.setAttribute(
                "aria-pressed",
                String(Boolean(isFavorite))
            );

            // 更新 Bootstrap Icon
            const icon = button.querySelector("i");

            if (icon) {

                icon.classList.toggle(
                    "bi-heart",
                    !isFavorite
                );

                icon.classList.toggle(
                    "bi-heart-fill",
                    Boolean(isFavorite)
                );

            }

            // 更新無障礙文字
            const productName = button.dataset.productName || "商品";

            let label;

            if (!currentUser) {

                label = `登入後即可收藏：${productName}`;

            } else {

                label = isFavorite
                    ? `取消收藏：${productName}`
                    : `加入收藏：${productName}`;

            }

            button.setAttribute("aria-label", label);

        });

    }


    // ==================================
    // OPEN LOGIN MODAL
    // ==================================

    function openLoginModal() {

        const modalElement = document.querySelector(
            "#memberModal"
        );

        if (!modalElement) {

            console.error("找不到 memberModal，請確認 member-modal.html 已載入。");

            alert("登入視窗尚未載入，請重新整理頁面後再試。");

            return;

        }

        if (!window.bootstrap?.Modal) {

            console.error("Bootstrap Modal 尚未載入。");

            alert("登入功能載入失敗，請重新整理頁面後再試。");

            return;

        }

        const modal = window.bootstrap.Modal.getOrCreateInstance(
            modalElement
        );

        modal.show();

    }


    // ==================================
    // RENDER MEMBER FAVORITES
    // ==================================

    function renderFavorites() {

        const favoriteList = document.querySelector(
            "#favorite-list"
        );

        const favoriteEmpty = document.querySelector(
            "#favorite-empty"
        );

        // 非會員頁不需要產生收藏清單
        if (!favoriteList || !favoriteEmpty) {
            return;
        }

        // 清除舊內容
        favoriteList.replaceChildren();


        // 未登入狀態
        if (!currentUser) {

            favoriteList.hidden = true;

            favoriteEmpty.hidden = false;

            favoriteEmpty.textContent =
                "Please sign in to view your favorites.";

            return;

        }


        const favorites = getFavorites();

        const hasFavorites = favorites.length > 0;


        // 更新空白狀態
        favoriteList.hidden = !hasFavorites;

        favoriteEmpty.hidden = hasFavorites;

        favoriteEmpty.textContent =
            "You haven't saved any items yet.";


        // 建立商品卡片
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


            // PRODUCT NAME
            const name = document.createElement("h4");

            name.className = "favorite-card-name";

            name.textContent = product.name;


            // PRODUCT PRICE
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

            removeButton.setAttribute(
                "aria-label",
                `取消收藏：${product.name}`
            );

            removeButton.setAttribute(
                "aria-pressed",
                "true"
            );


            // HEART ICON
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

    async function toggleFavorite(button) {

        // 防止短時間重複點擊
        if (button.dataset.processing === "true") {
            return;
        }

        button.dataset.processing = "true";

        try {

            // 每次操作前重新確認登入狀態
            const { data, error } = await supabase.auth.getSession();

            if (error) throw error;

            currentUser = data.session?.user || null;


            // 未登入：不允許收藏
            if (!currentUser) {

                updateFavoriteButtons();

                renderFavorites();

                openLoginModal();

                return;

            }


            // 取得商品資料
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

                ? favorites.filter(
                    item => item.id !== product.id
                )

                : [...favorites, product];


            // 儲存資料
            const saved = saveFavorites(updatedFavorites);

            if (!saved) {

                alert("收藏儲存失敗，請稍後再試。");

                return;

            }


            // 更新畫面
            updateFavoriteButtons();

            renderFavorites();


        } catch (error) {

            console.error("收藏操作失敗：", error);

            alert("目前無法確認會員登入狀態，請稍後再試。");

        } finally {

            delete button.dataset.processing;

        }

    }


    // ==================================
    // CLICK EVENT
    // ==================================

    document.addEventListener("click", event => {

        if (!(event.target instanceof Element)) {
            return;
        }

        const button = event.target.closest(".favorite-btn");

        if (!button) {
            return;
        }

        event.preventDefault();

        toggleFavorite(button);

    });


    // ==================================
    // AUTH STATE
    // ==================================

    supabase.auth.onAuthStateChange((event, session) => {

        currentUser = session?.user || null;

        // 登入、登出或初始狀態更新後同步收藏
        updateFavoriteButtons();

        renderFavorites();

    });


    // ==================================
    // INITIALIZE SESSION
    // ==================================

    async function initializeFavorites() {

        try {

            const { data, error } = await supabase.auth.getSession();

            if (error) throw error;

            currentUser = data.session?.user || null;

            updateFavoriteButtons();

            renderFavorites();

        } catch (error) {

            console.error("無法初始化收藏功能：", error);

        }

    }


    // ==================================
    // SYNC BETWEEN BROWSER TABS
    // ==================================

    window.addEventListener("storage", event => {

        const currentKey = getFavoritesKey();

        if (
            event.key !== currentKey &&
            event.key !== null
        ) {
            return;
        }

        updateFavoriteButtons();

        renderFavorites();

    });


    // ==================================
    // START
    // ==================================

    updateFavoriteButtons();

    renderFavorites();

    initializeFavorites();

})();