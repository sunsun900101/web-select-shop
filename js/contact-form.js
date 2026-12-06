(() => {
    "use strict";
    const form = document.querySelector("#contact-form");
    const frame = document.querySelector("#contact-response-frame");
    const message = document.querySelector("#form-message");
    if (!form || !frame || !message) return;
    const submit = form.querySelector('[type="submit"]');
    if (!submit) return;
    const fields = [...form.querySelectorAll('.form-control, .form-check-input')];
    const touched = new Set();
    let showingValidationError = false;
    let pending = null, lastPayload = "", requestId = "", timer;
    let startedAt = Date.now();
    const enabled = window.YOHAKU_CONFIG?.contactEnabled === true;
    submit.disabled = !enabled;
    if (!enabled) {
        submit.disabled = true;
        message.textContent = "聯絡表單目前暫停收件，請稍後再試。";
    }
    function validateField(field, normalize = false) {
        if (normalize && field.type !== "checkbox") field.value = field.value.trim();
        field.setCustomValidity("");
        const feedback = document.getElementById(`${field.id}-feedback`);
        if (field.type !== "checkbox" && (!field.value.trim() || (field.maxLength >= 0 && field.value.length > field.maxLength))) {
            field.setCustomValidity(feedback.textContent);
        }
        const valid = field.checkValidity();
        field.classList.toggle("is-valid", valid);
        field.classList.toggle("is-invalid", !valid);
        field.setAttribute("aria-invalid", String(!valid));
        field.setAttribute("aria-describedby", `${field.id}-${valid ? "valid-" : ""}feedback`);
        if (showingValidationError && fields.every(input => input.validity.valid)) {
            message.textContent = "";
            showingValidationError = false;
        }
        return valid;
    }
    for (const field of fields) {
        field.addEventListener("blur", () => {
            touched.add(field);
            validateField(field, true);
        });
        field.addEventListener("input", () => {
            if (touched.has(field)) validateField(field);
        });
        field.addEventListener("change", () => {
            touched.add(field);
            validateField(field, true);
        });
    }
    form.addEventListener("reset", () => {
        touched.clear();
        showingValidationError = false;
        for (const field of fields) {
            field.setCustomValidity("");
            field.classList.remove("is-valid", "is-invalid");
            field.removeAttribute("aria-invalid");
            field.setAttribute("aria-describedby", `${field.id}-feedback`);
        }
    });
    function withinResponseFrame(source) {
        // Apps Script HtmlService responds from a nested sandbox frame.
        try {
            for (let depth = 0; source && depth < 5; depth++) {
                if (source === frame.contentWindow) return true;
                if (source === source.parent) break;
                source = source.parent;
            }
        } catch { return false; }
        return false;
    }
    function trustedOrigin(origin) {
        try {
            const url = new URL(origin);
            return url.protocol === "https:" && (url.hostname === "script.google.com" || url.hostname === "script.googleusercontent.com" || url.hostname.endsWith(".googleusercontent.com"));
        } catch { return false; }
    }
    form.addEventListener("submit", event => {
        if (!enabled || pending) { event.preventDefault(); return; }
        const invalidFields = fields.filter(field => {
            touched.add(field);
            return !validateField(field, true);
        });
        if (invalidFields.length) {
            event.preventDefault();
            message.textContent = "請修正標示有誤的欄位後再送出。";
            showingValidationError = true;
            invalidFields[0].focus();
            return;
        }
        if (location.origin === "null" || !crypto.randomUUID) {
            event.preventDefault(); message.textContent = "請使用 HTTPS 或 localhost 開啟網站。"; return;
        }
        const payload = JSON.stringify(["name", "phone", "email", "message"].map(name => form.elements[name].value.trim()));
        if (payload !== lastPayload || !requestId) requestId = crypto.randomUUID();
        lastPayload = payload;
        form.elements.requestId.value = requestId;
        form.elements.parentOrigin.value = location.origin;
        form.elements.startedAt.value = String(startedAt);
        pending = requestId; submit.disabled = true; message.textContent = "資料傳送中…";
        timer = setTimeout(() => {
            pending = null; submit.disabled = false;
            message.textContent = "尚未收到回覆，資料可能已儲存；請保持內容不變後重試。";
        }, 45000);
    });
    window.addEventListener("message", event => {
        if (!trustedOrigin(event.origin) || !withinResponseFrame(event.source)) return;
        const data = event.data;
        if (!pending || !data || data.source !== "contact" || data.requestId !== pending || typeof data.success !== "boolean") return;
        clearTimeout(timer); pending = null; submit.disabled = false;
        message.textContent = data.success ? "感謝您的聯繫！我們已收到您的訊息。" : "資料未送出，請確認欄位或稍後再試。";
        if (data.success) { form.reset(); requestId = ""; lastPayload = ""; startedAt = Date.now(); }
    });
    window.addEventListener("pagehide", () => { clearTimeout(timer); form.reset(); pending = null; lastPayload = ""; requestId = ""; });
    window.addEventListener("pageshow", () => { submit.disabled = !enabled; startedAt = Date.now(); });
})();
