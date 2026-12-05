// ==================================
// GOOGLE LOGIN & MEMBER AUTH
// ==================================

(() => {

    // ==================================
    // SUPABASE CLIENT
    // ==================================

    const supabase = window.yohakuSupabase;

    if (!supabase) {
        console.error("Supabase 尚未初始化，請檢查 supabaseClient.js");
        return;
    }


    // ==================================
    // UPDATE MEMBER UI
    // ==================================

    function updateMemberUI(user) {

        const memberName = document.querySelector("#member-name");
        const memberEmail = document.querySelector("#member-email");
        const memberAvatar = document.querySelector("#member-avatar");
        const signoutButton = document.querySelector(".signout-btn");

        // 尚未登入
        if (!user) {

            if (memberName) {
                memberName.textContent = "Guest Member";
            }

            if (memberEmail) {
                memberEmail.textContent = "尚未登入";
            }

            if (memberAvatar) {
                memberAvatar.hidden = true;
                memberAvatar.removeAttribute("src");
            }

            if (signoutButton) {
                signoutButton.hidden = true;
            }

            return;
        }


        // 取得 Google 會員資料
        const metadata = user.user_metadata || {};

        const userName =
            metadata.full_name ||
            metadata.name ||
            metadata.user_name ||
            "Member";

        const userEmail = user.email || "";

        const userAvatar =
            metadata.avatar_url ||
            metadata.picture ||
            "";


        // 更新姓名
        if (memberName) {
            memberName.textContent = userName;
        }


        // 更新 Email
        if (memberEmail) {
            memberEmail.textContent = userEmail;
        }


        // 更新頭像
        if (memberAvatar) {

            if (userAvatar) {

                memberAvatar.src = userAvatar;
                memberAvatar.alt = `${userName} 的會員頭像`;
                memberAvatar.hidden = false;

                memberAvatar.onerror = () => {
                    memberAvatar.hidden = true;
                    memberAvatar.removeAttribute("src");
                };

            } else {

                memberAvatar.hidden = true;
                memberAvatar.removeAttribute("src");

            }

        }


        // 顯示登出按鈕
        if (signoutButton) {
            signoutButton.hidden = false;
        }


        // Console Debug
        console.log("========== 會員登入資訊 ==========");
        console.log("登入狀態：已登入");
        console.log("使用者名稱：", userName);
        console.log("Email：", userEmail);
        console.log("頭像：", userAvatar);
        console.log("Supabase User ID：", user.id);
        console.log("==================================");

    }



    // ==================================
    // MEMBER NAVIGATION
    // ==================================

    async function handleMemberClick(button) {

        if (button.disabled) return;

        button.disabled = true;

        try {

            // 取得目前 Supabase 登入狀態
            const { data, error } = await supabase.auth.getSession();

            if (error) throw error;


            // 已登入：前往會員專區
            if (data.session?.user) {

                const memberURL = new URL(
                    "member.html",
                    window.location.href
                );

                window.location.assign(memberURL.href);

                return;

            }


            // 尚未登入：開啟登入視窗
            const modalElement = document.querySelector("#memberModal");

            if (!modalElement) {

                throw new Error(
                    "找不到 memberModal，請確認 member-modal.html 已載入。"
                );

            }


            // 確認 Bootstrap Modal 已初始化
            if (!window.bootstrap?.Modal) {

                throw new Error("Bootstrap Modal 尚未載入。");

            }


            const modal = bootstrap.Modal.getOrCreateInstance(modalElement);

            modal.show();


        } catch (error) {

            console.error("會員導覽失敗：", error);

            alert("目前無法確認會員登入狀態，請稍後再試。");

        } finally {

            button.disabled = false;

        }

    }



    // ==================================
    // GOOGLE LOGIN
    // ==================================

    async function handleGoogleLogin(button) {

        if (button.disabled) return;

        button.disabled = true;

        try {

            const { error } = await supabase.auth.signInWithOAuth({

                provider: "google",

                options: {
                    redirectTo: window.location.href
                }

            });

            if (error) throw error;

        } catch (error) {

            console.error("Google 登入失敗：", error);

            button.disabled = false;

            alert("登入失敗，請稍後再試。");

        }

    }



    // ==================================
    // SIGN OUT
    // ==================================

    async function handleSignOut(button) {

        if (button.disabled) return;

        button.disabled = true;

        try {

            const { error } = await supabase.auth.signOut();

            if (error) throw error;

            console.log("會員已成功登出");

        } catch (error) {

            console.error("登出失敗：", error);

            alert("登出失敗，請稍後再試。");

        } finally {

            button.disabled = false;

        }

    }



    // ==================================
    // GLOBAL CLICK LISTENER
    // ==================================

    document.addEventListener("click", async (event) => {

        if (!(event.target instanceof Element)) return;


        // MEMBER
        const memberButton = event.target.closest(".member-trigger");

        if (memberButton) {

            event.preventDefault();

            await handleMemberClick(memberButton);

            return;

        }


        // GOOGLE LOGIN
        const googleButton = event.target.closest(".google-login-btn");

        if (googleButton) {

            event.preventDefault();

            await handleGoogleLogin(googleButton);

            return;

        }


        // SIGN OUT
        const signoutButton = event.target.closest(".signout-btn");

        if (signoutButton) {

            event.preventDefault();

            await handleSignOut(signoutButton);

        }

    });



    // ==================================
    // AUTH STATE
    // ==================================

    supabase.auth.onAuthStateChange((event, session) => {

        // 初始登入狀態、登入、更新會員或 Token 更新
        if (
            event === "INITIAL_SESSION" ||
            event === "SIGNED_IN" ||
            event === "USER_UPDATED" ||
            event === "TOKEN_REFRESHED"
        ) {

            updateMemberUI(session?.user || null);

        }


        // 登出
        if (event === "SIGNED_OUT") {

            updateMemberUI(null);

            console.log("會員已登出");

        }

    });

})();