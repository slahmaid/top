function splitGraphemes(text) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (s) => s.segment);
  }
  return [...text];
}

document.addEventListener('DOMContentLoaded', () => {
  const norrisLinks = document.querySelectorAll('a.norris');

  norrisLinks.forEach((link) => {
    const text = link.textContent.trim();
    link.setAttribute('aria-label', text);
    const chars = splitGraphemes(text);

    link.textContent = '';

    chars.forEach((char, index) => {
      const span = document.createElement('span');
      span.setAttribute('data-char', char);
      span.style.setProperty('--index', index);
      span.textContent = char;
      link.appendChild(span);
    });
  });
});
