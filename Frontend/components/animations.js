
document.addEventListener('DOMContentLoaded', () => {

    if (
        typeof gsap === 'undefined' ||
        typeof ScrollTrigger === 'undefined'
    ) {
        console.warn('CoreNest: GSAP unavailable');
        return;
    }

    gsap.registerPlugin(ScrollTrigger);

    if (window.matchMedia(
        '(prefers-reduced-motion: reduce)'
    ).matches) return;

    const navbar = document.querySelector('.navbar');

    if (navbar) {
        gsap.to(navbar, {
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            height: '100px',
            duration: 0.5,

            scrollTrigger: {
                trigger: document.body,
                start: 'top -10%',
                end: 'top -11%',
                scrub: 1
            }
        });
    }

    // Reusable scroll reveal animation
    gsap.utils.toArray('[data-cn-reveal]').forEach(element => {

        gsap.from(element, {
            y: 50,
            opacity: 0,
            duration: 1,
            ease: 'power2.out',

            scrollTrigger: {
                trigger: element,
                start: 'top 90%',
                end: 'top 78%',
                scrub: 1
            }
        });
    });

});
