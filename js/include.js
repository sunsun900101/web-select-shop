// ==================================
// COMMON COMPONENTS
// ==================================

(() => {

    // 取得目前 include.js 的位置
    const scriptURL = document.currentScript.src;

    // 計算專案根目錄（include.js 位於 js 資料夾）
    const projectRoot = new URL("../", scriptURL);

    async function loadComponents() {

        const components = document.querySelectorAll("[data-include]");

        await Promise.all(

            Array.from(components).map(async (element) => {

                const filePath = element.dataset.include;

                // 以專案根目錄為基準取得元件路徑
                const componentURL = new URL(filePath, projectRoot);

                try {

                    const response = await fetch(componentURL);

                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status}`);
                    }

                    const html = await response.text();

                    element.innerHTML = html;

                } catch (error) {

                    console.error(
                        `元件載入失敗：${componentURL.href}`,
                        error
                    );

                }

            })

        );

    }

    // 避免錯過 DOMContentLoaded 事件
    if (document.readyState === "loading") {

        document.addEventListener("DOMContentLoaded", loadComponents, {
            once: true
        });

    } else {

        loadComponents();

    }

})();