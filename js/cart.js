
// ==================================
// YOHAKU SHOPPING CART
// ==================================

(() => {

    "use strict";


    // ==================================
    // SETTINGS
    // ==================================

    const CART_KEY = "yohaku:cart";
    const MAX_QUANTITY = 99;

    const supabase = window.yohakuSupabase;

    if (!supabase) {
        console.error("Supabase 尚未初始化，請檢查 supabaseClient.js");
        return;
    }

    let currentUser = null;


    // ==================================
    // MEMBER STORAGE KEY
    // ==================================

    function getCartKey() {

        if (!currentUser?.id) {
            return null;
        }

        return `${CART_KEY}:${currentUser.id}`;

    }


    // ==================================
    // VALIDATE PRODUCT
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
    // GET CART
    // ==================================

    function getCart() {

        const key = getCartKey();

        if (!key) {
            return [];
        }

        try {

            const storedData = JSON.parse(
                localStorage.getItem(key) || "[]"
            );

            if (!Array.isArray(storedData)) {
                return [];
            }

            return storedData
                .filter(item => {

                    return (
                        isValidProduct(item) &&
                        Number.isInteger(item.quantity) &&
                        item.quantity >= 1
                    );

                })
                .map(item => ({

                    id: item.id,
                    name: item.name,
                    price: item.price,
                    image: item.image,

                    quantity: Math.min(
                        item.quantity,
                        MAX_QUANTITY
                    )

                }));

        } catch (error) {

            console.error("讀取購物車失敗：", error);

            return [];

        }

    }


    // ==================================
    // SAVE CART
    // ==================================

    function saveCart(cart) {

        const key = getCartKey();

        if (!key) {
            return false;
        }

        try {

            localStorage.setItem(
                key,
                JSON.stringify(cart)
            );

            return true;

        } catch (error) {

            console.error("儲存購物車失敗：", error);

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
    // WAIT FOR MEMBER MODAL
    // ==================================

    function waitForMemberModal(timeout = 5000) {

        const existingModal = document.querySelector(
            "#memberModal"
        );

        if (existingModal) {
            return Promise.resolve(existingModal);
        }

        return new Promise((resolve, reject) => {

            const observer = new MutationObserver(() => {

                const modal = document.querySelector(
                    "#memberModal"
                );

                if (modal) {

                    observer.disconnect();

                    clearTimeout(timer);

                    resolve(modal);

                }

            });


            // 等待 include.js 載入 Modal
            observer.observe(document.body, {

                childList: true,

                subtree: true

            });


            const timer = setTimeout(() => {

                observer.disconnect();

                reject(
                    new Error("登入視窗載入逾時，請重新整理頁面。")
                );

            }, timeout);

        });

    }


    // ==================================
    // OPEN LOGIN MODAL
    // ==================================

    async function openLoginModal() {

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
    // GET CURRENT USER
    // ==================================

    async function getCurrentUser() {

        const { data, error } = await supabase.auth.getSession();

        if (error) {
            throw error;
        }

        currentUser = data.session?.user || null;

        return currentUser;

    }


    // ==================================
    // ADD BUTTON FEEDBACK
    // ==================================

    function showAddSuccess(button) {

        const label = button.querySelector("span");

        const icon = button.querySelector("i");

        if (!label) return;

        // 保存原始文字
        const originalText =
            button.dataset.originalText || label.textContent;

        button.dataset.originalText = originalText;


        // 清除前一次計時
        if (button._cartFeedbackTimer) {

            clearTimeout(button._cartFeedbackTimer);

        }


        // 顯示加入成功
        label.textContent = "Added to cart";

        if (icon) {
            icon.className = "bi bi-check2";
        }

        button.classList.add("is-added");

        button.setAttribute(
            "aria-label",
            "已成功加入購物車"
        );


        // 恢復原本按鈕
        button._cartFeedbackTimer = setTimeout(() => {

            label.textContent = originalText;

            if (icon) {
                icon.className = "bi bi-cart";
            }

            button.classList.remove("is-added");

            button.setAttribute(
                "aria-label",
                `加入購物車：${button.dataset.productName}`
            );

            delete button._cartFeedbackTimer;

        }, 1600);

    }


    // ==================================
    // ADD TO CART
    // ==================================

    async function addToCart(button) {

        if (button.dataset.processing === "true") {
            return;
        }

        button.dataset.processing = "true";

        button.disabled = true;


        try {

            // ==================================
            // CHECK LOGIN STATUS
            // ==================================

            const user = await getCurrentUser();


            // 未登入：禁止加入購物車
            if (!user) {

                console.log("尚未登入，請先登入會員。");

                await openLoginModal();

                return;

            }


            // ==================================
            // GET PRODUCT DATA
            // ==================================

            const product = getProductData(button);

            if (!product) {

                throw new Error(
                    "商品資料不完整，請檢查 data-product-* 屬性。"
                );

            }


            // ==================================
            // GET EXISTING CART
            // ==================================

            const cart = getCart();

            const existingProduct = cart.find(
                item => item.id === product.id
            );


            // ==================================
            // UPDATE QUANTITY
            // ==================================

            if (existingProduct) {

                if (existingProduct.quantity >= MAX_QUANTITY) {

                    alert(
                        `單一商品最多只能加入 ${MAX_QUANTITY} 件。`
                    );

                    return;

                }

                existingProduct.quantity += 1;

            } else {

                // 新商品加入購物車
                cart.push({

                    ...product,

                    quantity: 1

                });

            }


            // ==================================
            // SAVE CART
            // ==================================

            const saved = saveCart(cart);

            if (!saved) {

                throw new Error(
                    "無法儲存購物車，請檢查瀏覽器儲存空間。"
                );

            }


            // ==================================
            // UPDATE UI
            // ==================================

            renderCart();

            showAddSuccess(button);


            // 通知其他購物車相關功能
            window.dispatchEvent(
                new CustomEvent("yohaku:cart-updated", {
                    detail: {
                        userId: currentUser.id,
                        cart: getCart()
                    }
                })
            );


            console.log("成功加入購物車：", product.name);

            console.log("目前購物車：", getCart());


        } catch (error) {

            console.error("加入購物車失敗：", error);

            alert(
                error.message || "加入購物車失敗，請稍後再試。"
            );

        } finally {

            button.disabled = false;

            delete button.dataset.processing;

        }

    }


    // ==================================
    // CREATE CART ACTION BUTTON
    // ==================================

    function createActionButton(
        action,
        productId,
        iconName,
        label
    ) {

        const button = document.createElement("button");

        button.type = "button";

        button.className = "cart-action-btn";

        button.dataset.cartAction = action;

        button.dataset.productId = productId;

        button.setAttribute("aria-label", label);


        const icon = document.createElement("i");

        icon.className = `bi ${iconName}`;

        icon.setAttribute("aria-hidden", "true");

        button.append(icon);

        return button;

    }


    // ==================================
    // RENDER CART
    // ==================================

    function renderCart() {

        const cartList = document.querySelector("#cart-list");

        const cartEmpty = document.querySelector("#cart-empty");

        const cartTotal = document.querySelector("#cart-total");


        // 目前不在會員頁
        if (!cartList || !cartEmpty || !cartTotal) {
            return;
        }


        cartList.replaceChildren();


        // 未登入
        if (!currentUser) {

            cartList.hidden = true;

            cartEmpty.hidden = false;

            cartEmpty.textContent =
                "Please sign in to view your cart.";

            cartTotal.textContent = formatPrice(0);

            return;

        }


        const cart = getCart();

        const hasItems = cart.length > 0;


        // EMPTY STATE
        cartList.hidden = !hasItems;

        cartEmpty.hidden = hasItems;

        cartEmpty.textContent =
            "Your cart is currently empty.";


        // TOTAL
        const total = cart.reduce((sum, item) => {

            return sum + item.price * item.quantity;

        }, 0);

        cartTotal.textContent = formatPrice(total);


        // ==================================
        // CART ITEMS
        // ==================================

        cart.forEach(product => {

            const item = document.createElement("article");

            item.className = "cart-item";


            // PRODUCT IMAGE
            const image = document.createElement("img");

            image.className = "cart-item-img";

            image.src = product.image;

            image.alt = product.name;


            // PRODUCT INFO
            const info = document.createElement("div");

            info.className = "cart-item-info";


            // PRODUCT NAME
            const name = document.createElement("h4");

            name.className = "cart-item-name";

            name.textContent = product.name;


            // PRODUCT PRICE
            const price = document.createElement("p");

            price.className = "cart-item-price";

            price.textContent = formatPrice(product.price);


            // QUANTITY CONTROL
            const quantityControl = document.createElement("div");

            quantityControl.className = "cart-quantity";


            // DECREASE
            const decreaseButton = createActionButton(
                "decrease",
                product.id,
                "bi-dash",
                `減少 ${product.name} 數量`
            );

            decreaseButton.disabled =
                product.quantity <= 1;


            // QUANTITY
            const quantity = document.createElement("span");

            quantity.className = "cart-quantity-value";

            quantity.textContent = String(product.quantity);

            quantity.setAttribute("aria-live", "polite");


            // INCREASE
            const increaseButton = createActionButton(
                "increase",
                product.id,
                "bi-plus",
                `增加 ${product.name} 數量`
            );

            increaseButton.disabled =
                product.quantity >= MAX_QUANTITY;


            quantityControl.append(
                decreaseButton,
                quantity,
                increaseButton
            );


            // SUBTOTAL
            const subtotal = document.createElement("p");

            subtotal.className = "cart-item-subtotal";

            subtotal.textContent = formatPrice(
                product.price * product.quantity
            );


            info.append(
                name,
                price,
                quantityControl,
                subtotal
            );


            // REMOVE BUTTON
            const removeButton = createActionButton(
                "remove",
                product.id,
                "bi-trash",
                `移除 ${product.name}`
            );

            removeButton.classList.add("cart-remove-btn");


            // APPEND
            item.append(
                image,
                info,
                removeButton
            );

            cartList.append(item);

        });

    }


    // ==================================
    // UPDATE CART
    // ==================================

    async function updateCart(button) {

        if (button.disabled) {
            return;
        }

        button.disabled = true;


        try {

            const user = await getCurrentUser();

            if (!user) {

                renderCart();

                await openLoginModal();

                return;

            }


            const action = button.dataset.cartAction;

            const productId = button.dataset.productId;

            const cart = getCart();

            const product = cart.find(
                item => item.id === productId
            );

            if (!product) {
                return;
            }


            // INCREASE
            if (action === "increase") {

                if (product.quantity < MAX_QUANTITY) {
                    product.quantity += 1;
                }

            }


            // DECREASE
            else if (action === "decrease") {

                if (product.quantity > 1) {
                    product.quantity -= 1;
                }

            }


            // REMOVE
            else if (action === "remove") {

                const updatedCart = cart.filter(
                    item => item.id !== productId
                );

                if (!saveCart(updatedCart)) {
                    throw new Error("無法儲存購物車資料。");
                }

                renderCart();

                return;

            }


            if (!saveCart(cart)) {
                throw new Error("無法更新購物車資料。");
            }


            renderCart();


        } catch (error) {

            console.error("更新購物車失敗：", error);

            alert("購物車更新失敗，請稍後再試。");

        } finally {

            button.disabled = false;

        }

    }


    // ==================================
    // CLICK EVENTS
    // ==================================

    document.addEventListener("click", event => {

        if (!(event.target instanceof Element)) {
            return;
        }


        // ADD TO CART
        const addButton = event.target.closest(".add-cart-btn");

        if (addButton) {

            event.preventDefault();

            addToCart(addButton);

            return;

        }


        // CART ACTIONS
        const actionButton = event.target.closest(
            "[data-cart-action]"
        );

        if (actionButton) {

            event.preventDefault();

            updateCart(actionButton);

        }

    });


    // ==================================
    // AUTH STATE
    // ==================================

    supabase.auth.onAuthStateChange((event, session) => {

        currentUser = session?.user || null;

        renderCart();

    });


    // ==================================
    // CROSS-TAB SYNC
    // ==================================

    window.addEventListener("storage", event => {

        if (
            event.key === getCartKey() ||
            event.key === null
        ) {

            renderCart();

        }

    });


    // ==================================
    // INITIALIZE
    // ==================================

    async function initializeCart() {

        try {

            currentUser = await getCurrentUser();

            renderCart();

            console.log(
                "YOHAKU Cart Initialized:",
                currentUser ? "Member logged in" : "Guest"
            );

        } catch (error) {

            console.error("購物車初始化失敗：", error);

        }

    }


    initializeCart();


})();
