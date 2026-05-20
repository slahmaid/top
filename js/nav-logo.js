(function () {
  const paths = document.querySelectorAll('.nav__logo-svg path');
  if (!paths.length || typeof gsap === 'undefined') return;

  const copper = 'hsl(25, 65%, 52%)';

  gsap.to(paths, {
    x: -500,
    ease: 'steps(5)',
    repeat: -1,
  });

  gsap.to(paths, {
    duration: 12,
    fill: (i) => (i === 0 ? copper : 'none'),
    stroke: (i) => (i === 0 ? 'none' : copper),
    repeat: -1,
  });
})();
