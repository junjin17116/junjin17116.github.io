/* Public quote feeds: Tencent Finance (China/US), NAVER Finance (KOSPI). */
(function () {
  'use strict';
  const status = document.getElementById('market-status');
  const button = document.getElementById('market-refresh');
  if (!status || !button) return;
  const cards = Object.fromEntries(Array.from(document.querySelectorAll('[data-market]')).map(card =>
    [card.dataset.market, card]));
  const tencentSymbols = Object.entries(cards).filter(([, card]) => card.dataset.marketSymbol)
    .map(([key, card]) => [key, card.dataset.marketSymbol]);
  const number = new Intl.NumberFormat('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const beijing = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  let timer, busy = false;
  function signed(x) { return (x > 0 ? '+' : x < 0 ? '−' : '') + number.format(Math.abs(x)); }
  function render(key, quote) {
    if (![quote.price, quote.change, quote.percent].every(Number.isFinite) || quote.price <= 0) throw new Error('Invalid quote');
    const card = cards[key];
    card.querySelector('[data-market-price]').textContent = number.format(quote.price);
    card.querySelector('[data-market-change]').textContent = signed(quote.change) + ' (' + signed(quote.percent) + '%)';
    card.querySelector('[data-market-asof]').textContent = quote.asof;
    card.querySelector('[data-market-state]').textContent = quote.state || '最近报价';
    card.dataset.direction = quote.change > 0 ? 'up' : quote.change < 0 ? 'down' : 'flat';
    card.dataset.loaded = 'true';
    card.dataset.stale = 'false';
  }
  function fail(key) {
    const card = cards[key];
    card.dataset.stale = 'true';
    card.querySelector('[data-market-state]').textContent = card.dataset.loaded === 'true'
      ? '更新失败 · 保留上次报价' : '暂不可用 · 点击名称查看';
    if (card.dataset.loaded !== 'true') card.querySelector('[data-market-asof]').textContent = '未取得报价；稍后自动重试';
  }
  async function tencent() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('https://qt.gtimg.cn/q=' + tencentSymbols.map(([, symbol]) => symbol).join(','), {
        cache: 'no-store', credentials: 'omit', signal: controller.signal
      });
      if (!response.ok) throw new Error('Quote service unavailable');
      const raw = new TextDecoder('gb18030').decode(await response.arrayBuffer());
      let succeeded = 0;
      for (const [key, symbol] of tencentSymbols) {
        try {
          const escaped = symbol.replace('.', '\\.');
          const match = raw.match(new RegExp('v_' + escaped + '="([^"\\r\\n]*)"'));
          if (!match) throw new Error('Missing quote');
          const values = match[1].split('~');
          const stamp = values[30];
          let asof;
          if (!symbol.startsWith('us.') && /^\d{14}$/.test(stamp)) {
            asof = stamp.slice(0, 4) + '-' + stamp.slice(4, 6) + '-' + stamp.slice(6, 8) + ' '
              + stamp.slice(8, 10) + ':' + stamp.slice(10, 12) + ':' + stamp.slice(12, 14) + ' 北京时间';
          } else if (symbol.startsWith('us.') && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(stamp)) {
            asof = stamp + ' 美国东部时间（ET）';
          } else { throw new Error('Missing quote timestamp'); }
          if ([3, 31, 32].some(i => !/^-?\d+(\.\d+)?$/.test(values[i] || ''))) throw new Error('Invalid fields');
          render(key, {price: Number(values[3]), change: Number(values[31]), percent: Number(values[32]), asof});
          succeeded++;
        } catch (_) { fail(key); }
      }
      return succeeded;
    } catch (_) { tencentSymbols.forEach(([key]) => fail(key)); return 0; }
    finally { clearTimeout(timeout); }
  }
  function kospi() {
    return new Promise(resolve => {
      const script = document.createElement('script');
      const callback = 'junJinKospiQuote' + Date.now();
      function finish(ok) {
        clearTimeout(timeout);
        script.remove();
        // Keep a harmless callback for a late network response after timeout.
        window[callback] = function () {};
        setTimeout(() => { delete window[callback]; }, 60000);
        if (!ok) fail('kospi');
        resolve(ok ? 1 : 0);
      }
      const timeout = setTimeout(() => finish(false), 12000);
      window[callback] = function (payload) {
        try {
          const result = payload && payload.result;
          const area = result && result.areas.find(item => item.name === 'SERVICE_INDEX');
          const q = area && area.datas.find(item => item.cd === 'KOSPI');
          if (payload.resultCode !== 'success' || !q || !Number.isFinite(result.time)
            || !['1', '2', '3', '4', '5'].includes(q.rf)
            || ![q.nv, q.cv, q.cr].every(Number.isFinite)) throw new Error('Invalid KOSPI response');
          const sign = ['1', '2'].includes(q.rf) ? 1 : ['4', '5'].includes(q.rf) ? -1 : 0;
          render('kospi', {price: q.nv / 100, change: sign * Math.abs(q.cv) / 100,
            percent: sign * Math.abs(q.cr), asof: '数据源时间：' + beijing.format(new Date(result.time)) + ' 北京时间',
            state: q.ms === 'OPEN' ? '交易中' : '最近报价'});
          finish(true);
        } catch (_) { finish(false); }
      };
      script.async = true;
      script.src = 'https://polling.finance.naver.com/api/realtime?query=SERVICE_INDEX:KOSPI&_callback=' + callback;
      script.onerror = () => finish(false);
      document.head.appendChild(script);
    });
  }
  async function refresh() {
    if (busy || document.hidden) return;
    busy = true;
    button.disabled = true;
    const results = await Promise.all([tencent(), kospi()]);
    const count = results.reduce((a, b) => a + b, 0);
    status.textContent = count ? '最近读取：' + beijing.format(new Date()) + ' 北京时间'
      + (count < Object.keys(cards).length ? ' · 部分行情暂不可用' : '') : '行情暂不可用；可点击指数名称查看。';
    busy = false;
    button.disabled = false;
  }
  function resume() {
    clearInterval(timer);
    if (!document.hidden) { refresh(); timer = setInterval(refresh, 30000); }
  }
  button.addEventListener('click', refresh);
  document.addEventListener('visibilitychange', resume);
  resume();
})();
