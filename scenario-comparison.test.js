import test from 'node:test';import assert from 'node:assert/strict';
import {defaults,solve} from './finance.js';import {runScenario,comparisonRows} from './scenario-comparison.js';
const plan={...defaults,portfolio:100000,cash:0,nominal:0,inflation:0,separateFiWithdrawals:true,fiWithdrawals:8000,fiRate:.04,fiBasis:'total',spending:1000,years:10};
test('Traditional comparison searches beyond saved target years and isolates source inputs',()=>{
 const s={plan,settings:{contribution:5000,years:5,adjust:true}},before=structuredClone(s);const r=runScenario('traditional','time',s,30);assert.ok(Math.abs(r.value-20)<1e-6);assert.deepEqual(s,before);
 const needed=runScenario('traditional','contribution',s,30);assert.ok(Math.abs(needed.value-20000)<.02);
});
test('Gap comparison varies periods and isolates solved amounts',()=>{
 const s={plan,settings:{adjust:true,years:10,index:0},periods:[{action:'contribute',amount:10000,years:null}]},before=structuredClone(s);
 const r=runScenario('gap','contribute',s,15);assert.ok(Math.abs(r.value-10000)<.02);assert.deepEqual(s,before);
 const bad=runScenario('gap','withdraw',s,15);assert.ok(bad.error);assert.equal(comparisonRows([r,bad],15)[2].s1,undefined);
});
test('Risk comparison preserves percentage withdrawals and matches its solver',()=>{
 const p={...plan,nominal:.08,withdrawalMode:'annual',withdrawalRate:.02};const expected=solve(p,'time');const r=runScenario('plan','time',{plan:p},30);assert.equal(r.value,expected.value);assert.equal(r.plan.withdrawalMode,'annual');
 assert.ok(runScenario('plan','time',{plan:{...p,nominal:null}},30).error);
});
test('Coast comparison handles all questions including an explicit stop date',()=>{
 const s={plan:{...plan,nominal:.05},settings:{years:20,contribution:10000,coastAt:5}};
 for(const q of ['amount','time','retirement','arrival']){const r=runScenario('coast',q,s,30);assert.equal(r.error,undefined,q);assert.ok(Number.isFinite(r.value));}
 assert.ok(runScenario('coast','arrival',{...s,settings:{...s.settings,coastAt:null}},30).error);
 const earlier=runScenario('coast','arrival',s,30),later=runScenario('coast','arrival',{...s,settings:{...s.settings,coastAt:10}},30);assert.ok(later.value<=earlier.value);
});
test('comparison nominal display preserves shared target and scheduled cash flows',()=>{
 const p={...plan,inflation:.025,futureChanges:[{kind:'income',amount:1000,start:0,adjust:true}]},r=runScenario('traditional','time',{plan:p,settings:{contribution:20000,adjust:true}},10);
 assert.equal(r.error,undefined);assert.ok(r.projection.rows[1].cash>0);const real=comparisonRows([r],10),nominal=comparisonRows([r],10,true);assert.equal(nominal[2].s0,real[2].s0*1.025**2);assert.equal(nominal[2].target,200000*1.025**2);
});
test('Ramp comparison varies income growth and keeps calculator settings isolated',()=>{
 const s={plan:{...defaults,fiBasis:'total'},settings:{spending:60000,startIncome:0,endIncome:80000,years:5,custom:false,cashStrategy:'first'}},before=structuredClone(s);
 const expected=runScenario('ramp','time',s,30),slower=runScenario('ramp','time',{...s,settings:{...s.settings,years:10}},30),stalled=runScenario('ramp','time',{...s,settings:{...s.settings,endIncome:0}},30);
 assert.equal(expected.error,undefined);assert.ok(expected.value<slower.value);assert.ok(slower.value<stalled.value);assert.deepEqual(s,before);assert.equal(comparisonRows([expected,slower],30).length,31);
 assert.ok(runScenario('ramp','time',{...s,settings:{...s.settings,years:null}},30).error);
});

test('Coast minimum leaves actual assets in projections above and below the threshold',()=>{
 for(const portfolio of [50000,300000]){
  const p={...plan,portfolio,nominal:.05},input={plan:p,settings:{years:10,contribution:0}},before=structuredClone(input);
  const r=runScenario('coast','amount',input,10);
  assert.equal(r.error,undefined);assert.equal(r.plan.portfolio,portfolio);
  assert.equal(r.projection.rows[0].investment,portfolio);
  assert.ok(Math.abs(r.projection.rows.at(-1).investment-portfolio*1.05**10)<.01);
  assert.ok(Math.abs(r.value-200000/1.05**10)<.02);
  assert.deepEqual(input,before);
 }
});
