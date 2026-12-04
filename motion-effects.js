
/* MASTERJIRO PICKS v1.5
   GSAP + Motion + Lenis
*/

import {
  animate,
  inView
} from 'https://cdn.jsdelivr.net/npm/motion@12.23.24/+esm';

const reduceMotion = window.matchMedia(
  '(prefers-reduced-motion: reduce)'
).matches;

const gsapReady = () =>
  typeof window.gsap !== 'undefined';

/* LENIS: SMOOTH SCROLL */
function initLenis() {
  if (reduceMotion || typeof window.Lenis === 'undefined') {
    return;
  }

  const lenis = new window.Lenis({
    duration: 1.05,
    smoothWheel: true,
    smoothTouch: false,
    wheelMultiplier: 0.9,
    touchMultiplier: 1.1
  });

  window.masterjiroLenis = lenis;

  function raf(time) {
    lenis.raf(time);
    window.requestAnimationFrame(raf);
  }

  window.requestAnimationFrame(raf);

  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', event => {
      const target = document.querySelector(
        link.getAttribute('href')
      );

      if (!target) return;

      event.preventDefault();

      lenis.scrollTo(target, {
        offset: -76,
        duration: 1.05
      });
    });
  });
}

/* GSAP: HERO ANIMATION */
function initGsap() {
  if (reduceMotion || !gsapReady()) return;

  const gsap = window.gsap;
  const heroCopy = document.querySelector('.hero-copy');
  const heroArt = document.querySelector('.hero-art');

  if (heroCopy && heroArt) {
    gsap.fromTo(
      heroCopy,
      { autoAlpha: 0, y: 28 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.85,
        ease: 'power3.out'
      }
    );

    gsap.fromTo(
      heroArt,
      { autoAlpha: 0, y: 20, scale: 0.96 },
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 1,
        delay: 0.12,
        ease: 'power3.out'
      }
    );
  }
}

/* MOTION: SCROLL REVEAL */
function initMotionReveals() {
  if (reduceMotion) return;

  const reveal = element => {
    if (element.hasAttribute('data-motion-reveal')) return;

    element.setAttribute('data-motion-reveal', '');
    element.style.opacity = '0';

    inView(
      element,
      () => {
        animate(
          element,
          {
            opacity: [0, 1],
            y: [18, 0]
          },
          {
            duration: 0.65,
            easing: [0.22, 1, 0.36, 1]
          }
        );

        return () => {};
      },
      { amount: 0.12 }
    );
  };

  document.querySelectorAll(
    '.trust-inner, .section-heading, .about-inner, .affiliate-note, .product-card'
  ).forEach(reveal);

  const grid = document.getElementById('productGrid');

  if (grid) {
    new MutationObserver(() => {
      grid.querySelectorAll('.product-card').forEach(reveal);
    }).observe(grid, {
      childList: true
    });
  }
}

/* GSAP: PRODUCT CARD HOVER */
function initCardHover() {
  if (reduceMotion || !gsapReady()) return;

  document.addEventListener('pointerover', event => {
    const card = event.target.closest('.product-card');

    if (!card || card.contains(event.relatedTarget)) return;

    window.gsap.to(card, {
      y: -5,
      duration: 0.22,
      ease: 'power2.out'
    });
  });

  document.addEventListener('pointerout', event => {
    const card = event.target.closest('.product-card');

    if (!card || card.contains(event.relatedTarget)) return;

    window.gsap.to(card, {
      y: 0,
      duration: 0.25,
      ease: 'power2.out'
    });
  });
}

/* INITIALIZE */
function init() {
  initLenis();
  initGsap();
  initMotionReveals();
  initCardHover();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, {
    once: true
  });
} else {
  init();
}
