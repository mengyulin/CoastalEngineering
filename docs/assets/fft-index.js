// Keep bookmarks to the former single-page lecture working.
(() => {
  const sections = {
    waves: ['domain', 'waves', 'mix'],
    series: ['dft', 'projection'],
    analysis: ['sampling', 'sampling-lab', 'first-fft', 'spectrum', 'five', 'five-lab',
      'leakage', 'window-lab', 'project', 'review', 'quiz']
  };
  function followBookmark() {
    const key = location.hash.slice(1);
    if (key === 'intro-lab') return location.replace('fft-waves.html#mix');
    for (const [page, names] of Object.entries(sections)) {
      if (names.includes(key)) location.replace('fft-' + page + '.html#' + key);
    }
  }
  followBookmark();
  window.addEventListener('hashchange', followBookmark);
})();
