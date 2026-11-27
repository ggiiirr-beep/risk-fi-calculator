import test from 'node:test';import assert from 'node:assert/strict';
import {defaults} from './finance.js';import {periodFlows} from './period-flows.js';import {rampDefaults,rampPeriods,rampCoverage,projectRamp} from './ramp-fi.js';import {projectGap} from './gap-fi.js';import {pathYear,guardrailPaths} from './guardrail-paths.js';import {guardrailDefaults,buildProbabilityModel,scheduledYear,validateGuardrails} from './guardrails.js';
const p={...defaults,portfolio:1e6,cash:0,returnMode:'nominal',nominal:0,inflation:0,cashNominal:0,targetOverride:true,target:1e8,futureChanges:[]};
const close=(a,b)=>assert.ok(Math.abs(a-b)<.01,`${a} != ${b}`);
test('ramp integrates both sides of break-even without netting away withdrawals',()=>{assert.deepEqual(periodFlows({action:'ramp',amount:-60000,endAmount:20000,years:4},0,4),{withdrawal:90000,contribution:10000});});
test('Gap Fi ramp crosses zero and continues with final period',()=>{const q=projectGap(p,[{action:'ramp',amount:-60000,endAmount:20000,years:4},{action:'contribute',amount:20000,years:null}],{maxYears:5,stopAtGoal:false});close(q.rows.at(-1).total,940000);close(q.rows.reduce((s,r)=>s+r.withdrawals,0),90000);close(q.rows.reduce((s,r)=>s+r.contributions,0),30000);});
test('Ramp Fi calculates exact coverage and cumulative drawdown',()=>{const s={...rampDefaults,years:4};close(rampCoverage(s),3);const q=projectRamp(p,s,{maxYears:4,stopAtGoal:false});close(q.rows.at(-1).total,920000);});
test('custom income allows pauses and uneven increases',()=>{const s={...rampDefaults,custom:true,years:3,incomes:[0,0,60000,100000]};close(rampCoverage(s),2);const periods=rampPeriods(s);assert.equal(periods.length,4);assert.equal(periods.at(-1).amount,40000);});
test('ramp validation rejects missing endpoint, unbounded ramp and invalid duration',()=>{assert.throws(()=>projectGap(p,[{action:'ramp',amount:0,endAmount:20000,years:null}]));assert.throws(()=>rampPeriods({...rampDefaults,years:0}));assert.throws(()=>rampPeriods({...rampDefaults,custom:true,incomes:[0]}));});
test('guardrails apply ramp contributions and withdrawal scaling consistently',()=>{const a={...guardrailDefaults,goal:'fi',fiBasis:'total',years:4,portfolio:1e6,initialCash:0,fiWithdrawals:36800,fiRate:.04,model:'parametric',stockMean:0,stockVol:0,inflation:0,cashReturn:0,reserveYears:0,pathPeriods:rampPeriods({...rampDefaults,years:4}),pathWithdrawalBase:60000,pathAdjust:true,futureChanges:[]};validateGuardrails(a);const model=buildProbabilityModel(a);let investment=1e6;for(let y=0;y<4;y++)investment=scheduledYear(a,investment,0,60000,1,1,false,y).investment;close(investment,920000);assert.equal(model.probability(1e6,0,60000,4),1);assert.equal(model.probability(1e6,0,61000,4),0);assert.deepEqual(pathYear(a,3),{factor:0,contribution:10000});});
test('Ramp FI is available as a guardrail source without mutating shared plan',()=>{const paths=guardrailPaths(p,[{action:'even',amount:0,years:null}],{mode:'time'},{mode:'amount',years:30},rampDefaults);assert.equal(paths.ramp.label,'Ramp Fi');assert.equal(paths.ramp.periods[0].action,'ramp');});

test('shape preserves endpoints and orders intermediate income and expense coverage',async()=>{
 const {shapedRampIncomes}=await import('./ramp-fi.js');
 const curves=[-1,0,1].map(shape=>shapedRampIncomes(0,80000,10,shape));
 for(const curve of curves){assert.equal(curve.length,11);assert.equal(curve[0],0);assert.equal(curve[10],80000);assert.ok(curve.every((v,i)=>i===0||v>=curve[i-1]));}
 assert.equal(curves[1][5],40000);assert.ok(curves[0][5]>curves[1][5]);assert.ok(curves[2][5]<curves[1][5]);
 const coverage=curves.map(incomes=>rampCoverage({...rampDefaults,years:10,custom:true,incomes}));assert.ok(coverage[0]<coverage[1]&&coverage[1]<coverage[2]);
 assert.deepEqual(shapedRampIncomes(10000,80000,1,1),[10000,80000]);
 assert.equal(shapedRampIncomes(10000,10000,50,-1).every(v=>v===10000),true);
 assert.throws(()=>shapedRampIncomes(0,80000,0,0));
});

test('independent spending ramp combines both timelines and holds endpoints',async()=>{
 const {rampIncome,rampSpending,rampDuration}=await import('./ramp-fi.js');
 const s={...rampDefaults,years:2,startIncome:20000,endIncome:100000,spendingRamp:{enabled:true,startIncome:40000,endIncome:80000,years:4}};
 assert.equal(rampDuration(s),4);close(rampIncome(s,3),100000);close(rampSpending(s,3),70000);close(rampSpending(s,20),80000);
 close(rampCoverage(s),2/3);
 const q=projectRamp(p,s,{maxYears:5,stopAtGoal:false});close(q.rows.at(-1).total,1100000);assert.equal(q.target,p.target);
 assert.deepEqual(rampPeriods(s).at(-1),{action:'contribute',amount:20000,years:null});
});
test('spending can decrease or use custom yearly amounts without changing income',async()=>{
 const {rampSpending,rampIncome}=await import('./ramp-fi.js');
 const s={...rampDefaults,startIncome:50000,endIncome:50000,years:1,spendingRamp:{enabled:true,startIncome:80000,endIncome:20000,years:3,custom:true,incomes:[80000,80000,20000,20000]}};
 close(rampCoverage(s),1.5);close(rampSpending(s,1.5),50000);close(rampIncome(s,1.5),50000);
 close(projectRamp(p,s,{maxYears:3,stopAtGoal:false}).rows.at(-1).total,1000000);
 assert.throws(()=>rampPeriods({...s,spendingRamp:{...s.spendingRamp,incomes:[1]}}));
 assert.throws(()=>rampPeriods({...s,spendingRamp:{...s.spendingRamp,years:0}}));
});
test('disabled spending ramp preserves existing projections and serialized plans',()=>{
 const s={...rampDefaults,spendingRamp:{enabled:false,incomes:[-1]}};
 assert.deepEqual(projectRamp(p,JSON.parse(JSON.stringify(s))),projectRamp(p,rampDefaults));
});
test('amount solvers honor spending curve and preserve starting spending',async()=>{
 const {solveRamp,rampSpending}=await import('./ramp-fi.js');
 const plan={...p,target:900000};
 const s={...rampDefaults,mode:'spending',deadline:5,years:2,startIncome:50000,endIncome:80000,spendingRamp:{enabled:true,startIncome:40000,endIncome:60000,years:3,custom:true,incomes:[40000,45000,55000,60000]}};
 const solved=solveRamp(plan,s);close(rampSpending(solved.settings,0),40000);close(rampSpending(solved.settings,3),solved.amount);
 assert.ok(solved.projection.rows.at(-1).total>=900000-.1);assert.equal(solved.projection.shortfall,null);
 assert.equal(s.spendingRamp.endIncome,60000);
 const income=solveRamp(plan,{...s,mode:'income'});assert.deepEqual(income.settings.spendingRamp,s.spendingRamp);assert.ok(income.projection.rows.at(-1).total>=900000-.1);
});

test('chosen retirement date stops income and switches to FI withdrawals',async()=>{
 const {rampRetirementAt}=await import('./ramp-fi.js');
 const plan={...p,target:2000000,fiRate:.04};
 const s={...rampDefaults,startIncome:100000,endIncome:100000,spending:40000,years:2,retirementMode:'date',retirementYears:2};
 const q=projectRamp(plan,s,{maxYears:4,stopAtGoal:false});
 close(q.rows.at(-1).total,960000); // +60k twice, then -80k twice
 close(q.rows[2].contributions,60000);close(q.rows[3].contributions,0);close(q.rows[3].withdrawals,80000);
 assert.equal(rampRetirementAt(s,1),2);assert.equal(q.reached,null);
 assert.throws(()=>projectRamp(plan,{...s,retirementYears:-1}));
 assert.throws(()=>projectRamp(plan,{...s,retirementYears:1.5}));
});
test('continuing to earn ignores FI retirement date; legacy plans keep existing behavior',async()=>{
 const plan={...p,target:1100000,fiRate:.04},s={...rampDefaults,startIncome:100000,endIncome:100000,spending:40000,years:2};
 const legacy=projectRamp(plan,s,{maxYears:4,stopAtGoal:false,retirementAt:2});
 close(legacy.rows.at(-1).total,1032000);
 close(projectRamp(plan,{...s,retirementMode:'never'},{maxYears:4,stopAtGoal:false,retirementAt:2}).rows.at(-1).total,1240000);
 close(projectRamp(plan,{...s,retirementMode:'date',retirementYears:3},{maxYears:4,stopAtGoal:false,retirementAt:2}).rows.at(-1).total,1136000);
});
test('retiring now retains separately scheduled income and preserves the FI target',()=>{
 const plan={...p,target:2000000,fiRate:.04,futureChanges:[{kind:'income',amount:20000,start:0,end:null,adjust:true}]};
 const s={...rampDefaults,retirementMode:'date',retirementYears:0};
 const q=projectRamp(plan,s,{maxYears:2,stopAtGoal:false});close(q.rows.at(-1).total,880000);assert.equal(q.target,2000000);
});
test('calculator and lifetime comparison apply the same chosen retirement policy',async()=>{
 const {comparisonProjection}=await import('./projection-policy.js');
 for(const retirementMode of ['fi','date','never']){
 const settings={...rampDefaults,startIncome:100000,endIncome:100000,retirementMode,retirementYears:3};
 assert.deepEqual(comparisonProjection('ramp',p,settings,[],5,'life',2),projectRamp(p,settings,{maxYears:5,stopAtGoal:false,retirementAt:2}));
 }
});
