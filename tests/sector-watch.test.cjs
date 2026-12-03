const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const {parseBatch, readQuote, marketTime} = require('../assets/sector-watch');
const NY = 'America/New_York', CN = 'Asia/Shanghai';

function fields(code, stamp, percent) {
  const row = Array(33).fill('');
  Object.assign(row, {2: code, 3: '141.16', 4: '144.86', 30: stamp, 31: '-3.70', 32: percent});
  return row;
}
const us = fields('SOXX.OQ', '2026-12-02 16:00:01', '-2.55');
const cn = fields('512480', '20261203161500', '-1.41');
const line = (symbol, row) => 'v_' + symbol + '="' + row.join('~') + '";';

test('reads each ETF’s own return and exchange-local stamp, independent of source order', () => {
  const batch = parseBatch(line('sh512480', cn) + '\r\n' + 'v_pv_none_match="1";' + line('usSOXX', us));
  assert.deepEqual(readQuote(batch.get('usSOXX'), 'usSOXX', NY),
    {stamp: '2026-12-02 16:00:01', percent: -2.55});
  assert.deepEqual(readQuote(batch.get('sh512480'), 'sh512480', CN),
    {stamp: '2026-12-03 16:15:00', percent: -1.41});
  assert.equal(readQuote(batch.get('usSOXX'), 'usSMH', NY), null);
  assert.equal(readQuote(batch.get('usSOXX'), 'usSOXX', CN), null);
  for (const [idx, bad] of [[32, ''], [32, '--'], [3, '0.00'], [4, ''], [30, '2026-02-30 16:00:01'],
    [30, '20261202160001']]) {
    const row = [...us]; row[idx] = bad;
    assert.equal(readQuote(row, 'usSOXX', NY), null);
  }
});

test('freshness compares times in the exchange’s own zone in summer and winter', () => {
  assert.equal(marketTime(Date.parse('2026-12-02T21:00:01Z'), NY), '2026-12-02 16:00:01');
  assert.equal(marketTime(Date.parse('2026-08-04T20:00:01Z'), NY), '2026-08-04 16:00:01');
  assert.equal(marketTime(Date.parse('2026-08-04T20:00:01Z'), CN), '2026-08-05 04:00:01');
});

test('one request refreshes the visible board, preserves the latest real quote on errors, and recovers', async () => {
  const cards = [['usSOXX', NY], ['sh512480', CN], ['usSOXX', NY]].map(([symbol, zone]) => {
    const nodes = {'[data-sector-change]': {}, '[data-sector-asof]': {}};
    return {dataset: {sectorSymbol: symbol, sectorZone: zone}, nodes, querySelector: s => nodes[s]};
  });
  const listeners = {}, intervals = new Map(), requests = [];
  const status = {}, button = {addEventListener: (k, f) => { listeners[k] = f; }};
  const document = {hidden: false, getElementById: k => k === 'sector-status' ? status : button,
    addEventListener: (k, f) => { listeners[k] = f; }, querySelectorAll: () => cards};
  let sequence = 0, now = Date.parse('2026-12-02T21:04:00Z'), payload = line('usSOXX', us);
  runInNewContext(readFileSync(require.resolve('../assets/sector-watch'), 'utf8'), {
    document, TextDecoder, AbortController, Date: class extends Date { static now() { return now; } },
    setTimeout, clearTimeout, setInterval: (f, delay) => { intervals.set(++sequence, {f, delay}); return sequence; },
    clearInterval: id => intervals.delete(id), fetch: async (url, opts) => {
      requests.push(url); assert.equal(opts.credentials, 'omit');
      if (payload === null) throw Error('offline');
      return {ok: true, arrayBuffer: async () => Buffer.from(payload, 'ascii')};
    }
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(requests, ['https://qt.gtimg.cn/q=usSOXX,sh512480']);
  assert.equal([...intervals.values()][0].delay, 60000);
  const value = i => cards[i].nodes['[data-sector-change]'].textContent;
  const asof = i => cards[i].nodes['[data-sector-asof]'].textContent;
  assert.equal(value(0), '−2.55%');
  assert.equal(asof(0), '2026-12-02 16:00:01 美东时间');
  assert.equal(cards[0].dataset.stale, 'false');
  assert.equal(value(1), '—');
  assert.equal(value(2), value(0));
  assert.match(status.textContent, /2\/3/);

  now = Date.parse('2026-12-03T08:16:00Z');
  payload += line('sh512480', fields('512480', '20261203161500', '1.41'));
  await [...intervals.values()][0].f();
  assert.match(asof(0), /较早报价/);
  assert.equal(cards[0].dataset.stale, 'true');
  assert.equal(value(1), '+1.41%');
  assert.equal(asof(1), '2026-12-03 16:15:00 北京时间');

  payload = null;
  await listeners.click();
  assert.match(status.textContent, /未能取得行情/);
  assert.equal(value(0), '−2.55%');
  assert.match(asof(0), /^2026-12-02 16:00:01 美东时间.*更新失败/);
  assert.equal(button.disabled, false);

  payload = line('usSOXX', fields('SOXX.OQ', '2026-12-01 16:00:00', '+4.20'))
    + line('sh512480', fields('512480', '20261203161501', '-0.00'));
  await listeners.click();
  assert.equal(value(0), '−2.55%');
  assert.equal(value(1), '0.00%');
  assert.equal(cards[1].dataset.direction, 'flat');
  assert.equal(cards[1].dataset.stale, 'false');
  assert.doesNotMatch(asof(1), /失败/);

  document.hidden = true;
  listeners.visibilitychange();
  assert.equal(intervals.size, 0);
  const before = requests.length;
  await listeners.click();
  assert.equal(requests.length, before);
  document.hidden = false;
  listeners.visibilitychange();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requests.length, before + 1);
  assert.equal(intervals.size, 1);
});
