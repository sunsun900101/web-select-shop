$(function () {

    // Initialize Swiper
    if ($('.mySwiper').length > 0 && typeof Swiper !== 'undefined') {

        const swiper = new Swiper('.mySwiper', {
            spaceBetween: 30,
            effect: 'fade',

            autoplay: {
                delay: 3000,
                disableOnInteraction: false,
            },

            navigation: {
                nextEl: '.swiper-button-next',
                prevEl: '.swiper-button-prev',
            },

            pagination: {
                el: '.swiper-pagination',
                clickable: true,
            },
        });
    }


    // deco-line-about
    const $about = $('.about-section');

    if ($about.length > 0) {

        const observer = new IntersectionObserver((entries) => {

            entries.forEach((entry) => {

                const isVisible = entry.isIntersecting;

                $(entry.target).toggleClass('is-visible', isVisible);

            });

        }, {
            threshold: 0,
            rootMargin: '-85% 0px -35% 0px',
        });

        $about.each(function () {
            observer.observe(this);
        });
    }

    // deco-line-magazine
    const $magazine = $('.magazine-section');

    if ($magazine.length > 0) {

        const observer = new IntersectionObserver((entries) => {

            entries.forEach((entry) => {

                const isVisible = entry.isIntersecting;

                $(entry.target).toggleClass('is-visible', isVisible);

            });

        }, {
            threshold: 0,
            rootMargin: '-150% 0px -120% 0px',
        });

        $magazine.each(function () {
            observer.observe(this);
        });
    }

});