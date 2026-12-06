(() => {
    "use strict";
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const slider = document.querySelector(".mySwiper");
    if (slider && window.Swiper) {
        const swiper = new Swiper(slider, {
            spaceBetween: 30, effect: "fade",
            autoplay: { delay: 3000, disableOnInteraction: true },
            pagination: { el: ".swiper-pagination", clickable: true },
            a11y: { enabled: true, paginationBulletMessage: "前往第 {{index}} 張圖片" }
        });
        let paused = media.matches;
        function sync() {
            const stop = paused || document.hidden;
            if (stop) swiper.autoplay.stop(); else swiper.autoplay.start();
            slider.setAttribute("aria-live", stop ? "polite" : "off");
        }
        slider.addEventListener("focusin", () => { paused = true; sync(); });
        slider.addEventListener("pointerdown", () => { paused = true; sync(); });
        media.addEventListener("change", () => { if (media.matches) { paused = true; sync(); } });
        document.addEventListener("visibilitychange", sync);
        sync();
    }
    for (const selector of [".about-section", ".magazine-section"]) {
        if (!("IntersectionObserver" in window)) continue;
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => entry.target.classList.toggle("is-visible", entry.isIntersecting));
        }, { threshold: 0.1 });
        document.querySelectorAll(selector).forEach(element => observer.observe(element));
    }
    const menu = document.querySelector(".member-menu");
    const tabs = document.querySelector("#productCategoryTabs");
    const desktop = matchMedia("(min-width: 768px)");
    function orientation() {
        tabs?.setAttribute("aria-orientation", desktop.matches ? "vertical" : "horizontal");
        menu?.setAttribute("aria-orientation", "vertical");
    }
    window.addEventListener("resize", orientation); orientation();
})();
