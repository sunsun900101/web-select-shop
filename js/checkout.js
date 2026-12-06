// ==================================
// YOHAKU CHECKOUT (FRONT-END DEMO)
// ==================================

(() => {

    "use strict";

    // ==================================
    // SETTINGS
    // ==================================

    const CART_KEY_PREFIX = "yohaku:cart";
    const SHIPPING_FEE = 0;
    const MAX_QUANTITY = 99;

    const supabase = window.yohakuSupabase;

    let currentUser = null;
    let isSubmitting = false;


    // ==================================
    // DOM ELEMENTS
    // ==================================

    const elements = {
        loading: document.querySelector("#checkout-loading"),
        guest: document.querySelector("#checkout-guest"),
        accessMessage: document.querySelector("#checkout-access-message"),
        form: document.querySelector("#checkout-form"),
        name: document.querySelector("#checkout-name"),
        email: document.querySelector("#checkout-email"),
        list: document.querySelector("#checkout-list"),
        empty: document.querySelector("#checkout-empty"),
        itemCount: document.querySelector("#checkout-item-count"),
        subtotal: document.querySelector("#checkout-subtotal"),
        shipping: document.querySelector("#checkout-shipping"),
        total: document.querySelector("#checkout-total"),
        submit: document.querySelector("#checkout-submit"),
        status: document.querySelector("#checkout-status"),
        success: document.querySelector("#checkout-success"),
        successReference: document.querySelector("#checkout-success-reference"),
        successTotal: document.querySelector("#checkout-success-total")
    };


    // ==================================
    // CHECK REQUIRED ELEMENTS
    // ==================================

    const hasRequiredElements = Object.values(elements).every(Boolean);

    if (!hasRequiredElements) {
        console.error("Checkout 頁面缺少必要的 HTML 元素，請確認 checkout.html。");
        return;
    }


    // ==================================
    // FORMAT PRICE
    // ==================================

    function formatPrice(price) {
        return `¥ ${price.toLocaleString("en-US")}`;
    }


    // ==================================
    // CART STORAGE
    // Must match js/cart.js:
    // yohaku:cart:{supabase user id}
    // ==================================

    function getCartStorageKey(userId) {

        if (!userId) {
            return null;
        }

        return `${CART_KEY_PREFIX}:${userId}`;

    }


    // ==================================
    // VALIDATE CART ITEM
    // localStorage is client-side data and must not be
    // treated as trusted pricing/order data by a real API.
    // ==================================

    function isValidCartItem(item) {

        if (!item || typeof item !== "object") {
            return false;
        }

        const validId =
            typeof item.id === "string" &&
            /^[a-z0-9-]+$/i.test(item.id);

        const validName =
            typeof item.name === "string" &&
            item.name.trim().length > 0 &&
            item.name.length <= 120;

        const validPrice =
            Number.isSafeInteger(item.price) &&
            item.price >= 0;

        const validImage =
            typeof item.image === "string" &&
            /^images\/[a-zA-Z0-9/_\-.]+$/.test(item.image) &&
            !item.image.split("/").includes("..");

        const validQuantity =
            Number.isInteger(item.quantity) &&
            item.quantity >= 1 &&
            item.quantity <= MAX_QUANTITY;

        return (
            validId &&
            validName &&
            validPrice &&
            validImage &&
            validQuantity
        );

    }


    // ==================================
    // GET CURRENT MEMBER CART
    // ==================================

    function getCart(userId) {

        const storageKey = getCartStorageKey(userId);

        if (!storageKey) {
            return [];
        }

        try {

            const storedCart = JSON.parse(
                localStorage.getItem(storageKey) || "[]"
            );

            if (!Array.isArray(storedCart)) {
                return [];
            }

            return storedCart
                .filter(isValidCartItem)
                .map(item => ({
                    id: item.id,
                    name: item.name.trim(),
                    price: item.price,
                    image: item.image,
                    quantity: item.quantity
                }));

        } catch (error) {

            console.error("讀取結帳購物車失敗：", error);
            return [];

        }

    }


    // ==================================
    // RENDER CART ITEMS
    // ==================================

    function renderCart() {

        const cart = getCart(currentUser?.id);

        elements.list.replaceChildren();

        const hasItems = cart.length > 0;
        const totalQuantity = cart.reduce(
            (sum, item) => sum + item.quantity,
            0
        );

        const subtotal = cart.reduce(
            (sum, item) => sum + item.price * item.quantity,
            0
        );

        const total = subtotal + SHIPPING_FEE;

        elements.list.hidden = !hasItems;
        elements.empty.hidden = hasItems;
        elements.itemCount.textContent =
            `${totalQuantity} ${totalQuantity === 1 ? "item" : "items"}`;

        elements.subtotal.textContent = formatPrice(subtotal);
        elements.shipping.textContent = formatPrice(SHIPPING_FEE);
        elements.total.textContent = formatPrice(total);

        elements.submit.disabled = !hasItems || isSubmitting;


        // Create each product row with safe DOM methods.
        cart.forEach(product => {

            const item = document.createElement("li");
            item.className = "checkout-product";

            const image = document.createElement("img");
            image.className = "checkout-product-image";
            image.src = product.image;
            image.alt = product.name;
            image.loading = "lazy";

            const info = document.createElement("div");
            info.className = "checkout-product-info";

            const name = document.createElement("p");
            name.className = "checkout-product-name";
            name.textContent = product.name;

            const quantity = document.createElement("span");
            quantity.className = "checkout-product-quantity";
            quantity.textContent = `Qty. ${product.quantity}`;

            info.append(name, quantity);

            const price = document.createElement("strong");
            price.className = "checkout-product-subtotal";
            price.textContent = formatPrice(
                product.price * product.quantity
            );

            item.append(image, info, price);
            elements.list.append(item);

        });

    }


    // ==================================
    // MEMBER UI
    // ==================================

    function fillMemberInformation(user) {

        const metadata = user?.user_metadata || {};

        const memberName =
            metadata.full_name ||
            metadata.name ||
            metadata.user_name ||
            "";

        if (memberName && !elements.name.value.trim()) {
            elements.name.value = memberName;
        }

        if (user?.email && !elements.email.value.trim()) {
            elements.email.value = user.email;
        }

    }


    function showGuestState(message = "Please sign in to view your cart and continue checkout.") {

        currentUser = null;

        elements.loading.hidden = true;
        elements.form.hidden = true;
        elements.guest.hidden = false;
        elements.success.hidden = true;
        elements.accessMessage.textContent = message;

    }


    function showMemberState(user) {

        currentUser = user || null;

        if (!currentUser) {
            showGuestState();
            return;
        }

        elements.loading.hidden = true;
        elements.guest.hidden = true;
        elements.form.hidden = false;
        elements.success.hidden = true;

        fillMemberInformation(currentUser);
        elements.status.textContent = "";

        renderCart();

    }


    // ==================================
    // SUBMIT DEMO CHECKOUT
    // No Supabase order table or payment provider
    // has been connected at this stage.
    // ==================================

    async function handleCheckoutSubmit(event) {

        event.preventDefault();

        if (isSubmitting) {
            return;
        }

        elements.status.textContent = "";

        if (!elements.form.reportValidity()) {
            return;
        }

        if (!supabase) {
            elements.status.textContent =
                "Checkout service is unavailable. Please refresh the page.";
            return;
        }

        isSubmitting = true;
        elements.submit.disabled = true;
        elements.submit.querySelector("span").textContent = "Processing...";

        try {

            // Re-check the session immediately before confirmation.
            const { data, error } = await supabase.auth.getSession();

            if (error) {
                throw error;
            }

            const user = data.session?.user || null;

            if (!user) {
                showGuestState();
                return;
            }

            // Read the latest cart again instead of trusting old page state.
            const cart = getCart(user.id);

            if (cart.length === 0) {
                currentUser = user;
                renderCart();
                elements.status.textContent =
                    "Your cart is empty. Please return to your cart and add an item.";
                return;
            }

            const subtotal = cart.reduce(
                (sum, item) => sum + item.price * item.quantity,
                0
            );

            const orderTotal = subtotal + SHIPPING_FEE;
            const storageKey = getCartStorageKey(user.id);

            // Generate a local demo reference only.
            const demoReference = `DEMO-${Date.now().toString(36).toUpperCase()}`;

            // This prototype does not send personal details to a server.
            // It only clears this member's local cart after the demo step.
            localStorage.removeItem(storageKey);

            elements.successReference.textContent = demoReference;
            elements.successTotal.textContent = formatPrice(orderTotal);

            elements.form.hidden = true;
            elements.success.hidden = false;
            elements.loading.hidden = true;
            elements.guest.hidden = true;

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });

        } catch (error) {

            console.error("結帳確認失敗：", error);

            elements.status.textContent =
                "Unable to complete this demo checkout. Please try again.";

        } finally {

            isSubmitting = false;
            elements.submit.querySelector("span").textContent = "Confirm an order";

            if (!elements.form.hidden) {
                renderCart();
            }

        }

    }


    // ==================================
    // INITIALIZE
    // ==================================

    async function initializeCheckout() {

        if (!supabase) {

            showGuestState(
                "Unable to connect to the member service. Please refresh the page and try again."
            );

            return;

        }

        try {

            const { data, error } = await supabase.auth.getSession();

            if (error) {
                throw error;
            }

            const user = data.session?.user || null;

            if (user) {
                showMemberState(user);
            } else {
                showGuestState();
            }

        } catch (error) {

            console.error("結帳頁面初始化失敗：", error);

            showGuestState(
                "Unable to verify your sign-in status. Please refresh the page and try again."
            );

        }

    }


    // ==================================
    // EVENTS
    // ==================================

    elements.form.addEventListener("submit", handleCheckoutSubmit);

    // Keep the summary in sync when another browser tab changes the cart.
    window.addEventListener("storage", event => {

        const currentCartKey = getCartStorageKey(currentUser?.id);

        if (currentCartKey && (event.key === currentCartKey || event.key === null)) {
            renderCart();
        }

    });

    // Keep the checkout page in sync with Supabase sign-in state.
    if (supabase) {

        supabase.auth.onAuthStateChange((event, session) => {

            const user = session?.user || null;

            if (user) {
                showMemberState(user);
            } else if (event === "SIGNED_OUT") {
                showGuestState();
            }

        });

    }

    initializeCheckout();

})();