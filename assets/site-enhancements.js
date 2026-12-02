/* New Year dates use Asia/Shanghai, independently of the visitor's time zone. */
(function (root) {
  'use strict';
  const DAY = 86400000;
  const OFFSET = 8 * 3600000;
  const lunarCache = new Map();
  // Observatory dates take priority: some ICU releases misdate 2027 by one day.
  // https://www.weather.gov.hk/en/Observatorys-Blog/109092/
  const verifiedLunarDates = {
    2025: '2025-01-29', 2026: '2026-02-17', 2027: '2027-02-06',
    2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-03',
    2031: '2031-01-23', 2032: '2032-02-11', 2033: '2033-01-31', 2034: '2034-02-19'
  };
  function shanghaiYear(now) { return new Date(now + OFFSET).getUTCFullYear(); }
  function lunarNewYear(year) {
    if (verifiedLunarDates[year]) return Date.parse(verifiedLunarDates[year] + 'T00:00:00+08:00');
    if (lunarCache.has(year)) return lunarCache.get(year);
    let target = null;
    try {
      const fmt = new Intl.DateTimeFormat('en-u-ca-chinese', {
        timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric'
      });
      if (fmt.resolvedOptions().calendar !== 'chinese') throw new Error('Calendar unavailable');
      for (let day = 21; day <= 52; day++) {
        const date = Date.UTC(year, 0, day, 4);
        const parts = fmt.formatToParts(date);
        const month = parts.find(p => p.type === 'month');
        const lunarDay = parts.find(p => p.type === 'day');
        if (month && lunarDay && month.value === '1' && lunarDay.value === '1') {
          target = Date.UTC(year, 0, day) - OFFSET;
          break;
        }
      }
    } catch (_) { /* The verified date also supports older browsers for 2027. */ }
    if (target === null && year === 2027) target = Date.parse('2027-02-06T00:00:00+08:00');
    lunarCache.set(year, target);
    return target;
  }
  function holiday(kind, now) {
    let year = shanghaiYear(now);
    let target = kind === 'solar' ? Date.UTC(year, 0, 1) - OFFSET : lunarNewYear(year);
    if (target === null) return null;
    if (now >= target + DAY) {
      year++;
      target = kind === 'solar' ? Date.UTC(year, 0, 1) - OFFSET : lunarNewYear(year);
    }
    return target === null ? null : {year, target, celebrating: now >= target && now < target + DAY};
  }
  function remaining(target, now) {
    const seconds = Math.max(0, Math.ceil((target - now) / 1000));
    return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60, seconds % 60];
  }
  // Export the pure date functions only for command-line verification.
  if (typeof module === 'object' && module.exports) module.exports = {holiday, remaining, lunarNewYear};
  if (!root.document) return;
  const doc = root.document;
  const cards = Array.from(doc.querySelectorAll('[data-countdown]'));
  function put(el, value) { if (el && el.textContent !== value) el.textContent = value; }
  function tick() {
    const now = Date.now();
    for (const card of cards) {
      const kind = card.dataset.countdown;
      const next = holiday(kind, now);
      if (!next) { put(card.querySelector('[data-message]'), '暂时无法确定春节日期'); continue; }
      put(card.querySelector('[data-year]'), String(next.year));
      const date = new Date(next.target + OFFSET).toISOString().slice(0, 10);
      const time = card.querySelector('time');
      time.dateTime = new Date(next.target).toISOString();
      put(time, date.replaceAll('-', '.') + ' · 00:00 北京时间');
      remaining(next.target, now).forEach((value, index) => {
        put(card.querySelectorAll('[data-value]')[index], String(value).padStart(2, '0'));
      });
      put(card.querySelector('[data-message]'), next.celebrating
        ? (kind === 'solar' ? '元旦快乐，万事顺意！' : '新春快乐，阖家幸福！')
        : (kind === 'solar' ? '奔赴新岁，满怀期许' : '岁岁常欢愉，年年皆胜意'));
    }
  }
  let clock;
  function resume() {
    clearInterval(clock);
    tick();
    if (!doc.hidden && cards.length) clock = setInterval(tick, 1000);
  }
  if (cards.length) { resume(); doc.addEventListener('visibilitychange', resume); }

  // Match the complete stacked picture block, including its gap, to the portrait.
  const portrait = doc.querySelector('.portrait');
  const rail = doc.querySelector('.countdown-sidebar');
  const layout = doc.querySelector('.home-layout');
  if (portrait && rail && layout) {
    function matchPortraitHeight() {
      if (!root.matchMedia('(min-width:1480px)').matches) return;
      const photo = portrait.getBoundingClientRect();
      if (!photo.height) return;
      layout.style.setProperty('--portrait-height', photo.height + 'px');
      const headingHeight = rail.querySelector('.countdown-grid').getBoundingClientRect().top - rail.getBoundingClientRect().top;
      const top = Math.max(0, photo.top - layout.getBoundingClientRect().top - headingHeight);
      rail.style.setProperty('--countdown-rail-top', top + 'px');
    }
    matchPortraitHeight();
    portrait.addEventListener('load', matchPortraitHeight);
    root.addEventListener('resize', matchPortraitHeight);
    if (root.ResizeObserver) {
      const portraitObserver = new root.ResizeObserver(matchPortraitHeight);
      portraitObserver.observe(portrait);
    }
  }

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
