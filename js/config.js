// Public configuration only. Never add service-role keys or payment secrets.
window.YOHAKU_CONFIG = Object.freeze({
    commerceMode: "demo", // Enable "supabase" after applying and testing migrations.
    paymentsEnabled: false,
    contactEnabled: true // Contact submissions go to the existing Google Apps Script deployment.
});
