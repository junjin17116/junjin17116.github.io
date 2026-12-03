/* Festival dates are Beijing calendar days, independent of the viewer's time zone. */
(function () {
  'use strict';
  const DAY = 86400000;
  const OFFSET = 8 * 3600000;
  const fixed = {solar: '01-01', labor: '05-01', national: '10-01'};
  const lunarRules = {lunar: [1, 1, 0, 21, 32], dragon: [5, 5, 4, 24, 34], midautumn: [8, 15, 8, 5, 33]};
  const cache = new Map();

  // Outside the locally verified table, match the ordinary (not leap) lunar month.
  function lunarFallback(kind, year) {
    if (!(kind in lunarRules)) return null;
    const key = kind + year;
    if (cache.has(key)) return cache.get(key);
    const [month, day, startMonth, startDay, span] = lunarRules[kind];
    let result = null;
    try {
      const format = new Intl.DateTimeFormat('en-u-ca-chinese', {timeZone:'Asia/Shanghai', month:'numeric', day:'numeric'});
      if (format.resolvedOptions().calendar === 'chinese') {
        for (let i = 0; i < span; i++) {
          const midnight = Date.UTC(year, startMonth, startDay+i) - OFFSET;
          const parts = format.formatToParts(midnight + DAY/2);
          const matches = (type, value) => parts.some(p => p.type === type && p.value === String(value));
          if (matches('month',month) && matches('day',day)) { result = midnight; break; }
        }
      }
    } catch (_) { /* No Chinese calendar in this browser. */ }
    cache.set(key,result);
    return result;
  }
  function targetFor(kind, year, calendar) {
    const date = fixed[kind] || (calendar[year] && calendar[year][kind]);
    return date ? Date.parse(year+'-'+date+'T00:00:00+08:00') : lunarFallback(kind, year);
  }
  function nextHoliday(kind, now, calendar) {
    let year = new Date(now+OFFSET).getUTCFullYear();
    let target = targetFor(kind, year, calendar);
    if (target !== null && now >= target+DAY) target = targetFor(kind, ++year, calendar);
    return target === null ? null : {year,target,today: now >= target && now < target+DAY};
  }
  const beijingDay = instant => Math.floor((instant + OFFSET) / DAY);
  const daysRemaining = (target, now) => beijingDay(target) - beijingDay(now);
  if (typeof module !== 'undefined' && module.exports) module.exports = {nextHoliday,daysRemaining};
  if (typeof document === 'undefined') return;
  const grid = document.querySelector('.countdown-grid');
  if (!grid) return;
  const calendar = JSON.parse(document.getElementById('festival-calendar').textContent);
  const cards = Array.from(grid.children, el => ({
    el, kind:el.dataset.countdown, year:el.querySelector('[data-year]'), date:el.querySelector('time'),
    days:el.querySelector('[data-days-display]'), message:el.querySelector('[data-message]'),
    blessing:el.querySelector('[data-message]').textContent
  }));
  function put(el, text) { if (el.textContent !== text) el.textContent = text; }
  let lastDay, clock;
  function tick() {
    clearTimeout(clock);
    if (document.hidden) return;
    const now = Date.now(), day = beijingDay(now);
    if (day !== lastDay) {
      lastDay = day;
      for (const c of cards) {
        c.next = nextHoliday(c.kind, now, calendar);
        if (!c.next) {
          c.date.removeAttribute('datetime'); put(c.date,''); put(c.year,'');
          put(c.message,c.blessing); put(c.days,'日期待更新'); continue;
        }
        const iso = new Date(c.next.target+OFFSET).toISOString().slice(0,10);
        c.date.dateTime = iso;
        put(c.date, iso.replaceAll('-','.'));
        put(c.days,c.next.today ? '就是今天' : '还有 '+daysRemaining(c.next.target,now)+' 天');
        put(c.year,String(c.next.year)); put(c.message,c.next.today ? c.el.dataset.greeting : c.blessing);
      }
      const order = cards.slice().sort((a,b)=>(a.next?.target ?? Infinity)-(b.next?.target ?? Infinity));
      order.forEach((c,i)=>{ if (grid.children[i] !== c.el) grid.insertBefore(c.el,grid.children[i]); });
    }
    const nextMidnight = (day + 1) * DAY - OFFSET;
    clock = setTimeout(tick, Math.max(0, nextMidnight - Date.now()));
  }
  tick();
  document.addEventListener('visibilitychange',tick);
  window.addEventListener('pageshow',tick);
})();
