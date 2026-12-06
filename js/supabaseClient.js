(() => {
    "use strict";
    if (!window.supabase) return;
    window.yohakuSupabase = window.supabase.createClient(
        "https://ivwqvzoecizgkftdqpor.supabase.co",
        "sb_publishable_QaCjYG2wcwqPmWQb2jsTMA_71BX4n_n",
        { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } }
    );
})();
