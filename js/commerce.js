(() => {
    "use strict";
    const auth = window.yohakuAuth;
    const client = window.yohakuSupabase;
    const remote = window.YOHAKU_CONFIG.commerceMode === "supabase";
    const catalog = window.YOHAKU_CATALOG;
    let userId = auth?.user?.id || null;
    let version = 0;
    let cart = [], favorites = [];
    let error = "";
    let busy = false;
    let readVersion = 0;
    const notify = () => window.dispatchEvent(new Event("yohaku:commerce"));
    function clearDemo() {
        Object.keys(sessionStorage).filter(k => k.startsWith("yohaku:demo:")).forEach(k => sessionStorage.removeItem(k));
    }
    function demoKey(kind) { return `yohaku:demo:${userId}:${kind}`; }
    function readDemo(kind) {
        try {
            const rows = JSON.parse(sessionStorage.getItem(demoKey(kind)) || "[]");
            if (!Array.isArray(rows)) return [];
            const seen = new Set();
            return rows.slice(0, 100).flatMap(row => {
                const product = catalog.find(p => p.id === row.id);
                if (!product || seen.has(row.id)) return [];
                seen.add(row.id);
                if (kind === "cart" && (!Number.isInteger(row.quantity) || row.quantity < 1 || row.quantity > 99)) return [];
                return [{ ...product, quantity: kind === "cart" ? row.quantity : 1 }];
            });
        } catch { return []; }
    }
    function safeRows(rows) {
        return (rows || []).flatMap(row => {
            const p = row.products;
            if (!p || !/^images\/[a-zA-Z0-9/_\-.]+$/.test(p.image) || p.image.includes("..")) return [];
            return [{ id: p.id, name: p.name, price: p.price, image: p.image, quantity: row.quantity || 1 }];
        });
    }
    async function refresh() {
        const token = version, request = ++readVersion, owner = userId;
        if (!owner) return;
        try {
            let nextCart, nextFavorites;
            if (remote) {
                const results = await Promise.all([
                    client.from("cart_items").select("quantity,products(id,name,price,image)").eq("user_id", owner).order("product_id"),
                    client.from("favorites").select("products(id,name,price,image)").eq("user_id", owner).order("product_id")
                ]);
                if (results.some(r => r.error)) throw new Error("Unavailable");
                nextCart = safeRows(results[0].data);
                nextFavorites = safeRows(results[1].data);
            } else {
                nextCart = readDemo("cart"); nextFavorites = readDemo("favorites");
            }
            if (token !== version || request !== readVersion) return;
            cart = nextCart; favorites = nextFavorites; error = "";
        } catch {
            if (token !== version || request !== readVersion) return;
            cart = []; favorites = [];
            error = "會員資料暫時無法讀取，請稍後重新整理。";
        }
        notify();
    }
    async function mutate(kind, id, action) {
        if (!userId) { await auth.openLogin(); return; }
        if (busy) return;
        if (!/^[a-z0-9-]{1,80}$/.test(id)) return;
        const token = version, owner = userId;
        busy = true; notify();
        try {
            if (remote) {
                const result = kind === "cart"
                    ? await client.rpc("change_cart", { product: id, operation: action, expected_user: owner })
                    : action === "remove"
                        ? await client.from("favorites").delete().eq("user_id", owner).eq("product_id", id)
                        : await client.from("favorites").upsert({ user_id: owner, product_id: id });
                if (result.error) throw new Error("Unavailable");
            } else {
                const rows = readDemo(kind);
                const p = catalog.find(p => p.id === id);
                if (!p) throw new Error("Unknown product");
                const existing = rows.find(p => p.id === id);
                const next = action === "remove" ? rows.filter(p => p.id !== id) : rows;
                if (action !== "remove") {
                    if (existing && kind === "cart") existing.quantity = Math.min(99, Math.max(1, existing.quantity + (action === "decrease" ? -1 : 1)));
                    else if (!existing) next.push({ ...p, quantity: 1 });
                }
                sessionStorage.setItem(demoKey(kind), JSON.stringify(next.map(p => ({ id: p.id, quantity: p.quantity }))));
            }
            if (token !== version) return;
            await refresh();
            if (token === version && remote) channel?.postMessage("refresh");
        } catch {
            if (token === version) { error = "儲存失敗，請稍後再試。"; notify(); }
        } finally {
            if (token === version) { busy = false; notify(); }
        }
    }
    function completeDemoCheckout(expectedUser) {
        // A local preview must never clear a cloud cart or create a real order.
        if (remote || busy || !userId || userId !== expectedUser || auth.user?.id !== userId) return null;
        try {
            const items = readDemo("cart");
            if (!items.length) { cart = []; notify(); return null; }
            sessionStorage.removeItem(demoKey("cart"));
            readVersion++;
            cart = []; error = ""; notify();
            return items;
        } catch {
            error = "展示結帳暫時無法完成，請稍後再試。";
            notify();
            return null;
        }
    }
    window.yohakuCommerce = {
        get cart() { return cart.map(p => ({ ...p })); },
        get favorites() { return favorites.map(p => ({ ...p })); },
        get error() { return error; },
        get busy() { return busy; },
        get userId() { return userId; },
        remote, refresh, mutate, completeDemoCheckout,
        formatPrice: price => `¥ ${price.toLocaleString("en-US")}`
    };
    const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("yohaku:commerce") : null;
    if (channel) channel.onmessage = () => { if (remote) refresh(); };
    window.addEventListener("yohaku:auth", event => {
        const next = event.detail.user?.id || null;
        if (next !== userId || event.detail.changed) {
            version++; readVersion++; userId = next;
            cart = []; favorites = []; busy = false; error = ""; notify();
            if (next) {
                try {
                    const owner = sessionStorage.getItem("yohaku:demo:owner");
                    if (owner && owner !== next) clearDemo();
                    sessionStorage.setItem("yohaku:demo:owner", next);
                } catch { error = "瀏覽器儲存空間無法使用。"; }
                // Defer network requests until the Supabase auth callback has released its lock.
                setTimeout(refresh, 0);
            }
        }
    });
    window.addEventListener("yohaku:logout", () => { try { clearDemo(); } catch {} });
    window.addEventListener("focus", () => { if (remote) refresh(); });
    if (userId) setTimeout(refresh, 0);
})();
