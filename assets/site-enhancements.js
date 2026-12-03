/* Site-wide page view counter. */
(function (root) {
  'use strict';
  if (!root.document) return;
  const doc = root.document;
  function put(el, value) { if (el && el.textContent !== value) el.textContent = value; }
  // A shared server-side counter, never a per-browser localStorage count.
  const count = doc.getElementById('busuanzi_value_site_pv');
  const fallback = doc.getElementById('visitor-count-fallback');
  const container = doc.getElementById('busuanzi_container_site_pv');
  if (count && fallback && container) {
    function showCount() {
      if (!/^\d+$/.test(count.textContent.trim())) return false;
      fallback.hidden = true;
      container.style.display = 'inline';
      return true;
    }
    const observer = new MutationObserver(showCount);
    observer.observe(count, {childList: true, characterData: true, subtree: true});
    setTimeout(function () {
      if (!showCount()) put(fallback, 'Website views · 网站浏览量：暂不可用');
    }, 12000);
    const script = doc.createElement('script');
    script.async = true;
    script.src = 'https://busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js';
    script.referrerPolicy = 'no-referrer-when-downgrade';
    script.onerror = function () {
      if (!showCount()) put(fallback, 'Website views · 网站浏览量：暂不可用');
    };
    doc.head.appendChild(script);
  }
})(typeof window === 'undefined' ? globalThis : window);
