/* Public TradingView embed: retain attribution and provider delay indicators. */
(function () {
  'use strict';
  const host = document.getElementById('market-quotes');
  const status = document.getElementById('market-status');
  if (!host || !status) return;
  const script = document.createElement('script');
  script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-market-quotes.js';
  script.async = true;
  script.textContent = JSON.stringify({
    width: '100%', height: 240,
    symbolsGroups: [{name: '主要指数', symbols: [
      {name: 'SSE:000001', displayName: '上证指数'},
      {name: 'SP:SPX', displayName: '标普500（美股）'},
      {name: 'TVC:KOSPI', displayName: 'KOSPI（韩股）'}
    ]}],
    showSymbolLogo: false, isTransparent: true,
    colorTheme: 'light', locale: 'zh_CN'
  });
  const timeout = setTimeout(function () {
    status.textContent = '行情加载较慢，可点击下方指数链接查看。';
  }, 15000);
  const observer = new MutationObserver(function () {
    const frame = host.querySelector('iframe');
    if (!frame) return;
    frame.title = '上证指数、美国标普500与韩国KOSPI行情';
    frame.addEventListener('load', function () {
      clearTimeout(timeout);
      status.hidden = true;
    }, {once: true});
    observer.disconnect();
  });
  observer.observe(host, {childList: true, subtree: true});
  script.onerror = function () {
    clearTimeout(timeout);
    status.textContent = '暂时无法连接行情，请点击下方指数链接查看。';
    observer.disconnect();
  };
  host.appendChild(script);
})();
