const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const {nextHoliday, daysRemaining} = require('../assets/holiday-clock');
const dates = require('../assets/festival-dates.json');
const midnight = date => Date.parse(date+'T00:00:00+08:00');
const next = (name, now) => nextHoliday(name,now,dates);

test('the seven 2027 holidays use their actual dates and Beijing midnight', () => {
  const expected = {solar:'01-01',lunar:'02-06',qingming:'04-05',labor:'05-01',dragon:'06-09',midautumn:'09-15',national:'10-01'};
  for (const [name,when] of Object.entries(expected)) {
    const target = midnight('2027-'+when);
    assert.equal(next(name, midnight('2026-12-03')).target, target);
    assert.equal(next(name,target-1).today,false);
    assert.equal(daysRemaining(target,target-1),1);
    assert.deepEqual(next(name,target),{year:2027,target,today:true});
    assert.equal(next(name,target+86400000-1).today,true);
    assert.equal(daysRemaining(target,target+1),0);
    assert.equal(next(name,target+86400000).year,2028);
  }
});
test('days change at Beijing midnight, including leap day, independent of UTC midnight', () => {
  const target = midnight('2028-03-01');
  for (const [utc,days] of [
    ['2028-02-28T15:59:59.999Z',2],
    ['2028-02-28T16:00:00.000Z',1],
    ['2028-02-29T00:00:00.000Z',1],
    ['2028-02-29T16:00:00.000Z',0]
  ]) assert.equal(daysRemaining(target,Date.parse(utc)),days);
});
test('autumn holidays may switch order or fall on the same day', () => {
  const sept2028=midnight('2028-09-01'), sept2031=midnight('2031-09-01');
  assert.equal(next('midautumn',sept2028).target,midnight('2028-10-03'));
  assert.ok(next('national',sept2028).target < next('midautumn',sept2028).target);
  assert.equal(next('midautumn',sept2031).target,next('national',sept2031).target);
});
test('the offline calendar covers all four moving dates each year through 2100', () => {
  for (let year=2026;year<=2100;year++) {
    for (const name of ['lunar','qingming','dragon','midautumn']) {
      const date = year+'-'+dates[year][name];
      const target = next(name,midnight(year+'-01-01')).target;
      assert.equal(new Date(target+8*3600000).toISOString().slice(0,10),date);
    }
  }
});

test('cards update at Beijing midnight and recover after a hidden or cached page resumes', () => {
  const day = 86400000, may1 = midnight('2027-05-01');
  let now = may1 - 1, sequence = 0;
  const timers = new Map(), listeners = {};
  const nodes = kind => {
    const date = {removeAttribute(name) { if (name === 'datetime') delete this.dateTime; }};
    const fields = {'time':date,'[data-year]':{},'[data-days-display]':{},'[data-message]':{textContent:'祝福'}};
    return {dataset:{countdown:kind,greeting:'节日快乐'},querySelector:s=>fields[s],fields};
  };
  const national = nodes('national'), labor = nodes('labor'), missing = nodes('qingming');
  const grid = {
    children:[national,missing,labor],
    insertBefore(el,before) {
      this.children.splice(this.children.indexOf(el),1);
      this.children.splice(this.children.indexOf(before),0,el);
    }
  };
  const document = {hidden:false,querySelector:()=>grid,getElementById:()=>({textContent:'{}'}),
    addEventListener:(type,fn)=>{listeners[type]=fn;}};
  runInNewContext(readFileSync(require.resolve('../assets/holiday-clock'),'utf8'),{
    Date:class extends Date {static now() {return now;}},
    document,window:{addEventListener:(type,fn)=>{listeners[type]=fn;}},
    setTimeout:(callback,delay)=>{timers.set(++sequence,{callback,delay}); return sequence;},
    clearTimeout:id=>timers.delete(id)
  });
  const days = card => card.fields['[data-days-display]'].textContent;
  function onlyTimer() {
    assert.equal(timers.size,1);
    return [...timers.values()][0];
  }
  assert.deepEqual(grid.children,[labor,national,missing]);
  assert.equal(days(missing),'日期待更新');
  assert.equal(missing.fields.time.dateTime,undefined);
  assert.equal(days(labor),'还有 1 天');
  assert.equal(labor.fields.time.dateTime,'2027-05-01');
  assert.equal(labor.fields.time.textContent,'2027.05.01');
  assert.equal(onlyTimer().delay,1);

  now = may1;
  onlyTimer().callback();
  assert.equal(days(labor),'就是今天');
  assert.equal(labor.fields['[data-message]'].textContent,'节日快乐');
  assert.equal(onlyTimer().delay,day);

  document.hidden = true;
  listeners.visibilitychange();
  assert.equal(timers.size,0);
  now = may1 + day + 43200000;
  document.hidden = false;
  listeners.visibilitychange();
  assert.deepEqual(grid.children,[national,labor,missing]);
  assert.equal(labor.fields.time.dateTime,'2028-05-01');
  assert.equal(days(labor),'还有 365 天');
  assert.equal(labor.fields['[data-message]'].textContent,'祝福');
  assert.equal(onlyTimer().delay,43200000);

  now = midnight('2027-10-01');
  listeners.pageshow();
  assert.equal(days(national),'就是今天');
  assert.equal(onlyTimer().delay,day);
});
