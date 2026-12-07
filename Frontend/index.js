
// ======================================
// CoreNest Homepage Animations
// ======================================

document.addEventListener("DOMContentLoaded", () => {

    const loader = document.getElementById("loader");
    const introText = document.getElementById("intro-text");
    const mainContent = document.getElementById("main");
    const video = document.querySelector(".video video");

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    // Fallback if GSAP is unavailable

    if (
        typeof gsap === "undefined" ||
        typeof ScrollTrigger === "undefined" ||
        reducedMotion
    ) {
        if (loader) loader.style.display = "none";
        if (mainContent) mainContent.style.display = "block";
        return;
    }

    gsap.registerPlugin(ScrollTrigger);

    // ======================================
    // Initialize Homepage Scroll Animations
    // ======================================

    function initializeAnimations() {

        // Horizontal scrolling text

        const horizontalSection =
            document.querySelector(".page4");

        const horizontalText =
            document.querySelector(".page4 h1");

        if (horizontalSection && horizontalText) {

            gsap.to(horizontalText, {
                xPercent: -80,
                ease: "none",

                scrollTrigger: {
                    trigger: horizontalSection,
                    start: "top top",
                    end: "+=300%",
                    pin: true,
                    scrub: 1.5,
                    invalidateOnRefresh: true
                }
            });
        }

        // Gradually darken the homepage

        if (mainContent) {

            gsap.to(mainContent, {
                backgroundColor: "rgba(0, 0, 0, 0.98)",
                ease: "none",

                scrollTrigger: {
                    trigger: mainContent,
                    start: "top -25%",
                    end: "top -100%",
                    scrub: 1.5
                }
            });
        }

        // Background video brightness and blur

        if (video) {

            gsap.fromTo(video, {
                filter: "brightness(0.8) blur(0px)"
            }, {
                filter: "brightness(0.2) blur(8px)",
                ease: "none",

                scrollTrigger: {
                    trigger: mainContent || document.body,
                    start: "top top",
                    end: "top -100%",
                    scrub: 1.5
                }
            });
        }

        // Button entrance animations

        gsap.utils.toArray(".btn-container, .btn")
            .forEach(element => {

                gsap.from(element, {
                    y: 50,
                    opacity: 0,
                    duration: 0.8,
                    ease: "power2.out",

                    scrollTrigger: {
                        trigger: element,
                        start: "top 95%",
                        toggleActions: "play none none none"
                    }
                });
            });

        // Feature card animations

        gsap.utils.toArray(".card-container")
            .forEach(element => {

                gsap.from(element, {
                    scale: 0.8,
                    opacity: 0,

                    scrollTrigger: {
                        trigger: element,
                        start: "top 90%",
                        end: "top 55%",
                        scrub: 1
                    }
                });
            });

        // Opening quote animation

        gsap.utils.toArray(".colon").forEach(element => {

            gsap.from(element, {
                y: -70,
                x: -70,

                scrollTrigger: {
                    trigger: element,
                    start: "top 90%",
                    end: "top 47%",
                    scrub: 1
                }
            });
        });

        // Closing quote animation

        gsap.utils.toArray(".colon2").forEach(element => {

            gsap.from(element, {
                y: 70,
                x: 70,

                scrollTrigger: {
                    trigger: element,
                    start: "top 100%",
                    end: "top 47%",
                    scrub: 1
                }
            });
        });

        // Paragraph animation

        gsap.utils.toArray(".para").forEach(element => {

            gsap.from(element, {
                y: 70,

                scrollTrigger: {
                    trigger: element,
                    start: "top 90%",
                    end: "top 47%",
                    scrub: 1
                }
            });
        });

        // Recalculate all scroll positions

        ScrollTrigger.sort();
        ScrollTrigger.refresh();

        if (document.fonts) {
            document.fonts.ready.then(() => {
                ScrollTrigger.refresh();
            });
        }
    }

    // ======================================
    // Splitting.js
    // ======================================

    if (typeof Splitting !== "undefined") {

        Splitting();

        gsap.from(".char", {
            duration: 1,
            opacity: 0,
            y: 50,
            stagger: 0.05,
            ease: "power2.out"
        });
    }

    // ======================================
    // Reveal Homepage
    // ======================================

    function revealHomepage() {

        if (loader) {
            loader.style.display = "none";
        }

        if (mainContent) {
            mainContent.style.display = "block";
        }

        requestAnimationFrame(() => {
            initializeAnimations();
        });
    }

    // ======================================
    // Homepage Loader
    // ======================================

    if (loader && introText) {

        const timeline = gsap.timeline({
            onComplete: revealHomepage
        });

        timeline
            .fromTo(introText, {
                opacity: 0,
                y: 150
            }, {
                duration: 1,
                opacity: 1,
                y: -20,
                ease: "power2.out"
            })
            .to(introText, {
                duration: 1,
                opacity: 0,
                y: 20,
                delay: 1,
                ease: "power2.in"
            })
            .to(loader, {
                duration: 0.5,
                opacity: 0
            });

    } else {

        revealHomepage();
    }

    window.addEventListener("load", () => {
        ScrollTrigger.refresh();
    });
});

