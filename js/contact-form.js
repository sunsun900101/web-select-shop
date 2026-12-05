
/* ==================================
   CONTACT FORM
================================== */

(() => {

    const contactForm = document.querySelector("#contact-form");

    // 非 Contact 頁面不執行
    if (!contactForm) {
        return;
    }


    // ----------------------------------
    // DOM ELEMENTS
    // ----------------------------------

    const responseFrame = document.querySelector(
        "#contact-response-frame"
    );

    const formMessage = document.querySelector(
        "#form-message"
    );

    const requestIdInput = document.querySelector(
        "#form-request-id"
    );

    const parentOriginInput = document.querySelector(
        "#form-parent-origin"
    );

    const submitButton = contactForm.querySelector(
        'button[type="submit"]'
    );


    // 確認必要元素存在
    if (
        !responseFrame ||
        !formMessage ||
        !requestIdInput ||
        !parentOriginInput ||
        !submitButton
    ) {

        console.error("[Contact] Form elements are missing.");

        return;

    }


    // ----------------------------------
    // STATE
    // ----------------------------------

    let currentRequestId = null;

    let lastRequestId = "";

    let lastPayloadSignature = "";

    let responseTimer = null;

    let isSubmitting = false;


    // ----------------------------------
    // BUTTON STATE
    // ----------------------------------

    const defaultButtonText = "確認送出";

    function setButtonState(isLoading) {

        submitButton.disabled = isLoading;

        submitButton.textContent = isLoading
            ? "送出中..."
            : defaultButtonText;

    }


    // ----------------------------------
    // MESSAGE STATE
    // ----------------------------------

    function showMessage(message, type = "") {

        formMessage.textContent = message;

        formMessage.classList.remove(
            "is-success",
            "is-error"
        );

        if (type) {

            formMessage.classList.add(type);

        }

    }


    // ----------------------------------
    // CREATE REQUEST ID
    // ----------------------------------

    function createRequestId() {

        // 優先使用 UUID
        if (
            window.crypto &&
            typeof window.crypto.randomUUID === "function"
        ) {

            return window.crypto.randomUUID();

        }


        // 使用安全亂數
        if (
            window.crypto &&
            typeof window.crypto.getRandomValues === "function"
        ) {

            const bytes = new Uint8Array(16);

            window.crypto.getRandomValues(bytes);

            return Array.from(bytes)
                .map(byte => byte.toString(16).padStart(2, "0"))
                .join("");

        }


        // 舊環境備援
        return (
            Date.now() +
            "-" +
            Math.random().toString(36).slice(2) +
            "-" +
            Math.random().toString(36).slice(2)
        );

    }


    // ----------------------------------
    // FORM DATA SIGNATURE
    // ----------------------------------

    function getPayloadSignature() {

        return JSON.stringify({

            name: contactForm.querySelector(
                '[name="name"]'
            ).value.trim(),

            phone: contactForm.querySelector(
                '[name="phone"]'
            ).value.trim(),

            email: contactForm.querySelector(
                '[name="email"]'
            ).value.trim(),

            message: contactForm.querySelector(
                '[name="message"]'
            ).value.trim()

        });

    }


    // ----------------------------------
    // GOOGLE ORIGIN VALIDATION
    // ----------------------------------

    function isTrustedGoogleOrigin(origin) {

        try {

            const url = new URL(origin);

            const hostname = url.hostname.toLowerCase();

            return (

                url.protocol === "https:" &&

                (

                    hostname === "script.google.com" ||

                    hostname === "googleusercontent.com" ||

                    hostname.endsWith(".googleusercontent.com")

                )

            );

        } catch (error) {

            return false;

        }

    }


    // ----------------------------------
    // FORM SUBMISSION
    // ----------------------------------

    contactForm.addEventListener("submit", (event) => {

        // 阻止重複提交
        if (isSubmitting) {

            event.preventDefault();

            return;

        }


        // 取得目前網站來源
        const pageOrigin = window.location.origin;


        // 不允許 file:// 來源
        if (!pageOrigin || pageOrigin === "null") {

            event.preventDefault();

            showMessage(
                "請透過 XAMPP 或網站伺服器開啟頁面。",
                "is-error"
            );

            return;

        }


        // 取得表單內容識別
        const signature = getPayloadSignature();


        // 相同內容重試時沿用相同 Request ID
        const requestId = (

            signature === lastPayloadSignature &&
            lastRequestId

        )

            ? lastRequestId

            : createRequestId();


        lastPayloadSignature = signature;

        lastRequestId = requestId;


        // 設定隱藏欄位
        requestIdInput.value = requestId;

        parentOriginInput.value = pageOrigin;


        // 更新提交狀態
        currentRequestId = requestId;

        isSubmitting = true;

        setButtonState(true);

        showMessage(
            "資料傳送中，請稍候...",
            ""
        );


        clearTimeout(responseTimer);


        // 等待伺服器回應
        responseTimer = setTimeout(() => {

            if (currentRequestId !== requestId) {
                return;
            }

            currentRequestId = null;

            isSubmitting = false;

            setButtonState(false);

            showMessage(
                "目前尚未收到伺服器回覆，資料可能已經儲存。請先確認收件紀錄；若要重試，請保持欄位內容不變，系統會沿用相同識別碼，避免重複寫入。",
                "is-error"
            );

        }, 45000);


        // 不使用 preventDefault()
        // 繼續將 POST 資料傳送到隱藏 iframe

    });


    // ----------------------------------
    // RECEIVE SERVER MESSAGE
    // ----------------------------------

    window.addEventListener("message", (event) => {


        // 1. 驗證 Google 網域
        if (!isTrustedGoogleOrigin(event.origin)) {

            return;

        }


        // 2. 取得回傳資料
        const data = event.data;


        // 3. 驗證資料格式
        if (
            !data ||
            typeof data !== "object" ||
            data.source !== "contact"
        ) {

            return;

        }


        // 4. 驗證 Request ID
        if (
            !currentRequestId ||
            data.requestId !== currentRequestId
        ) {

            return;

        }


        // ----------------------------------
        // 5. 清除等待狀態
        // ----------------------------------

        clearTimeout(responseTimer);

        currentRequestId = null;

        isSubmitting = false;

        setButtonState(false);


        // ----------------------------------
        // 6. SUCCESS
        // ----------------------------------

        if (data.success === true) {

            showMessage(
                "感謝您的聯繫！我們已收到您的訊息。",
                "is-success"
            );


            // 清空表單
            contactForm.reset();


            // 清除上次提交資訊
            lastRequestId = "";

            lastPayloadSignature = "";


        } else {


            // ----------------------------------
            // 7. ERROR
            // ----------------------------------

            showMessage(
                data.message ||
                "資料送出失敗，請稍後再試。",
                "is-error"
            );

            // 保留原始內容與 Request ID
            // 方便使用者再次安全提交

        }

    });


})();
