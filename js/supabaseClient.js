// ==================================
// SUPABASE CONFIGURATION
// ==================================

const SUPABASE_URL =
    "https://ivwqvzoecizgkftdqpor.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_QaCjYG2wcwqPmWQb2jsTMA_71BX4n_n";


// ==================================
// INITIALIZE SUPABASE
// ==================================

const { createClient } = window.supabase;

window.yohakuSupabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

console.log(
    "YOHAKU Supabase Connected:",
    Boolean(window.yohakuSupabase)
);