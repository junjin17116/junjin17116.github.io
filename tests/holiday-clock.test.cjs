const assert = require('node:assert/strict');
const {test} = require('node:test');
const {nextHoliday, remaining} = require('../assets/holiday-clock');
const dates = require('../assets/festival-dates.json');
const midnight = date => Date.parse(date+'T00:00:00+08:00');
const next = (name, now) => nextHoliday(name,now,dates);

test('the seven 2027 holidays use their actual dates and Beijing midnight', () => {
  const expected = {solar:'01-01',lunar:'02-06',qingming:'04-05',labor:'05-01',dragon:'06-09',midautumn:'09-15',national:'10-01'};
  for (const [name,when] of Object.entries(expected)) {
    const target = midnight('2027-'+when);
    assert.equal(next(name, midnight('2026-12-03')).target, target);
    assert.equal(next(name,target-1).today,false);
    assert.deepEqual(remaining(target,target-1),[0,0,0,1]);
    assert.deepEqual(next(name,target),{year:2027,target,today:true});
    assert.equal(next(name,target+86400000-1).today,true);
    assert.deepEqual(remaining(target,target+1),[0,0,0,0]);
    assert.equal(next(name,target+86400000).year,2028);
  }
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
