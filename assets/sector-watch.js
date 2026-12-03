/* Read regular-session percentage changes from Tencent Finance's public quote feed. */
(function () {
  'use strict';
  const endpoint = 'https://qt.gtimg.cn/q=';
  const validSymbol = /^(?:us[A-Z][A-Z0-9]{0,9}|(?:sh|sz)\d{6})$/;
  const labels = {'Asia/Shanghai': '北京时间', 'America/New_York': '美东时间'};
  const clocks = new Map();
  const decimals = new Intl.NumberFormat('en-US', {
    useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2
  });

  function marketTime(epoch, zone) {
    if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat('en-US', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }));
    const p = Object.fromEntries(clocks.get(zone).formatToParts(epoch).map(x => [x.type, x.value]));
    return p.year + '-' + p.month + '-' + p.day + ' ' + p.hour + ':' + p.minute + ':' + p.second;
  }

  function readQuote(fields, symbol, zone) {
    const us = symbol.startsWith('us');
    if (!fields || !validSymbol.test(symbol) || zone !== (us ? 'America/New_York' : 'Asia/Shanghai')) return null;
    const ticker = symbol.slice(2);
    if (fields[2] !== ticker && !(us && (fields[2] || '').startsWith(ticker + '.'))) return null;
    const numeric = v => /^[+-]?\d+(?:\.\d+)?$/.test(v || '') && Number.isFinite(Number(v));
    // [3] and [4] are the last and prior closing prices; [31] is the
    // absolute change; [32] is already a percentage, with no rescaling.
    if (![3, 4, 32].every(i => numeric(fields[i])) || +fields[3] <= 0 || +fields[4] <= 0) return null;
    const pattern = us ? /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)$/ :
      /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/;
    const parts = pattern.exec(fields[30] || '');
    if (!parts) return null;
    const [, y, m, d, h, min, s] = parts;
    const stamp = y + '-' + m + '-' + d + ' ' + h + ':' + min + ':' + s;
    // Validate the calendar fields; this UTC value is only for round-tripping,
    // not the actual instant of the exchange-local quote.
    const iso = stamp.replace(' ', 'T') + '.000Z';
    const dt = new Date(iso);
    if (!Number.isFinite(dt.valueOf()) || dt.toISOString() !== iso) return null;
    return {stamp, percent: +fields[32]};
  }

  function parseBatch(text) {
    const rows = new Map();
    // Read inert text only. The provider returns assignments, not JSON.
    const record = /(?:^|;)\s*v_([A-Za-z0-9]+)="([^"\r\n]*)"(?=\s*(?:;|$))/g;
    for (const match of text.matchAll(record)) rows.set(match[1], match[2].split('~'));
    return rows;
  }

  function mount(doc) {
    const status = doc.getElementById('sector-status'), button = doc.getElementById('sector-refresh');
    if (!status || !button) return;
    const entries = Array.from(doc.querySelectorAll('[data-sector][data-sector-symbol]')).map(card => ({
      card, symbol: card.dataset.sectorSymbol, zone: card.dataset.sectorZone, last: null,
      change: card.querySelector('[data-sector-change]'), asof: card.querySelector('[data-sector-asof]')
    })).filter(e => e.change && e.asof);
    if (!entries.length) return;
    const symbols = [...new Set(entries.map(e => e.symbol).filter(s => validSymbol.test(s)))];
    let busy = false, interval;

    function render(e, q, now) {
      // A partial or out-of-order response must not replace a newer quote.
      const valid = Boolean(q && q.stamp <= marketTime(now + 5 * 60000, e.zone)
        && (!e.last || q.stamp >= e.last.stamp));
      if (valid) e.last = q;
      const last = e.last;
      if (!last) {
        e.change.textContent = '—';
        e.asof.textContent = '暂未取得报价';
        e.card.dataset.direction = 'unknown';
        e.card.dataset.stale = 'true';
        return false;
      }
      const magnitude = decimals.format(Math.abs(last.percent));
      const sign = magnitude === '0.00' ? 0 : Math.sign(last.percent);
      e.change.textContent = (sign > 0 ? '+' : sign < 0 ? '−' : '') + magnitude + '%';
      e.card.dataset.direction = sign > 0 ? 'up' : sign < 0 ? 'down' : 'flat';
      const old = last.stamp < marketTime(now - 30 * 60000, e.zone);
      e.card.dataset.stale = String(old || !valid);
      const note = !valid ? ' · 更新失败，保留上次报价' : old ? ' · 较早报价' : '';
      e.asof.textContent = last.stamp + ' ' + labels[e.zone] + note;
      return valid;
    }

    async function refresh() {
      if (doc.hidden || busy) return;
      busy = true;
      button.disabled = true;
      let rows = new Map(), timeout;
      try {
        if (symbols.length) {
          const controller = new AbortController();
          timeout = setTimeout(() => controller.abort(), 12000);
          const response = await fetch(endpoint + symbols.join(','), {
            signal: controller.signal, cache: 'no-store', credentials: 'omit'
          });
          if (response.ok) rows = parseBatch(new TextDecoder('gb18030').decode(await response.arrayBuffer()));
        }
      } catch (_) {
        // Offline, timeout, and missing rows all retain the previous quote.
      } finally {
        clearTimeout(timeout);
        busy = false;
        button.disabled = false;
      }
      const now = Date.now();
      const count = entries.filter(e => render(e, readQuote(rows.get(e.symbol), e.symbol, e.zone), now)).length;
      const message = count ? '已读取 ' + count + '/' + entries.length + ' 项报价'
        + (count < entries.length ? '，部分未能更新。' : '。') : '此次未能取得行情，稍后将重试。';
      if (status.textContent !== message) status.textContent = message;
    }
    function resume() {
      clearInterval(interval);
      if (!doc.hidden) { refresh(); interval = setInterval(refresh, 60000); }
    }
    button.addEventListener('click', refresh);
    doc.addEventListener('visibilitychange', resume);
    resume();
  }

  if (typeof document !== 'undefined') mount(document);
  if (typeof module !== 'undefined' && module.exports) module.exports = {readQuote, parseBatch, marketTime};
})();
