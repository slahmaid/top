/* Animated connector lines for pricing section */
document.addEventListener('DOMContentLoaded', () => {
  const section = document.querySelector('.connector-section');
  const mainEl = document.querySelector('.connector-section .connector-main');
  if (!section || !mainEl || typeof gsap === 'undefined') return;

  gsap.registerPlugin(ScrollTrigger);

  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    scrub: true,
    onUpdate: (self) => {
      gsap.set(section, {
        '--strokeDashoffset': -2400 * self.progress,
      });
    },
  });

  gsap.set(mainEl, { autoAlpha: 1 });
});
