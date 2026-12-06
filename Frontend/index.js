if(typeof gsap !== 'undefined' && typeof Splitting !== 'undefined'){
// ================= GSAP Animations =================
gsap.to(".page4 h1", {
  xPercent: -80,
  scrollTrigger: {
    trigger: ".page4",
    scroller: "body",
    start: "top top",
    end: "top -400%",
    pin: true,
    scrub: 3,
  },
});



gsap.to("main", {
  backgroundColor: "#000",
  scrollTrigger: {
    trigger: "#main",
    scroller: "body",
    scrub: 2,
    start: "top -25%",
    end: "top -70%",
  },
});

gsap.from(".btn-container, .btn", {
  y: 50,
  opacity: 0,
  duration: 1,
  stagger: 0.4,
  scrollTrigger: {
    trigger: ".btn-container, .btn",
    scroller: "body",
    start: "top 90%",
    end: "top 78%",
    scrub: 4,
  },
});

gsap.from(".card-container", {
  scale: 0.8,
  opacity: 0,
  duration: 1,
  scrollTrigger: {
    trigger: ".card-container",
    scroller: "body",
    start: "top 90%",
    end: "top 55%",
    scrub: 1,
  },
});

gsap.from(".colon", {
  y: -70,
  x: -70,
  scrollTrigger: {
    trigger: ".colon",
    scroller: "body",
    start: "top 90%",
    end: "top 47%",
    scrub: 1,
  },
});

gsap.from(".colon2", {
  y: 70,
  x: 70,
  scrollTrigger: {
    trigger: ".colon2",
    scroller: "body",
    start: "top 100%",
    end: "top 47%",
    scrub: 1,
  },
});

gsap.from(".para", {
  y: 70,
  scrollTrigger: {
    trigger: ".colon",
    scroller: "body",
    start: "top 90%",
    end: "top 47%",
    scrub: 1,
  },
});

// ================= Active Nav Link =================
const links = document.querySelectorAll(".nav-links a");
links.forEach((link) => {
  if (link.href === window.location.href) {
    link.classList.add("active");
  }
});

// ================= Loader Animation =================
document.addEventListener("DOMContentLoaded", () => {
  const introText = document.getElementById("intro-text");
  const loader = document.getElementById("loader");
  const mainContent = document.getElementById("main"); // fixed id

  const tl = gsap.timeline();

  tl.to(introText, {
    duration: 1,
    opacity: 1,
    y: -20,
    ease: "power2.out",
  })
    .to(introText, {
      duration: 1,
      opacity: 0,
      y: 20,
      delay: 1,
      ease: "power2.in",
    })
    .to(loader, {
      duration: 0.5,
      opacity: 0,
      onComplete: () => {
        loader.style.display = "none";
        mainContent.style.display = "block";
      },
    });
});

// ================= Splitting.js =================
Splitting();

gsap.from(".char", {
  duration: 1,
  opacity: 0,
  y: 50,
  stagger: 0.05,
  ease: "power2.out",
});

gsap.from("#intro-text", {
  y: 150,
  duration: 1,
});

}else{document.getElementById('loader').style.display='none';document.getElementById('main').style.display='block';}
