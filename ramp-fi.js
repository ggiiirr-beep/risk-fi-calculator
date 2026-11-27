import {projectGap} from './gap-fi.js?v=20261103-consistency';
export const rampDefaults={mode:'time',deadline:20,spending:60000,startIncome:0,endIncome:80000,years:5,custom:false,incomes:[],cashStrategy:'first',retirementMode:'fi',retirementYears:20};
// Both curves use the same annual endpoints and hold their final amount thereafter.
function curveValues(s){
 if(![s.startIncome,s.endIncome].every(v=>Number.isFinite(v)&&v>=0)||!Number.isInteger(s.years)||s.years<1||s.years>50)throw Error('Enter nonnegative amounts and a ramp of 1 to 50 whole years.');
 const values=s.custom?s.incomes:Array.from({length:s.years+1},(_,i)=>s.startIncome+(s.endIncome-s.startIncome)*i/s.years);
 if(!Array.isArray(values)||values.length!==s.years+1||!values.every(v=>Number.isFinite(v)&&v>=0))throw Error('Enter an amount for the start and each year of your ramp.');
 return values;
}
function curveAt(values,year){const t=Math.max(0,Math.min(year,values.length-1)),i=Math.floor(t);return i===values.length-1?values[i]:values[i]+(values[i+1]-values[i])*(t-i);}
export function rampDuration(settings){return Math.max(settings.years,settings.spendingRamp?.enabled?settings.spendingRamp.years:0);}
export function rampSpending(settings,year){if(settings.spendingRamp?.enabled)return curveAt(curveValues(settings.spendingRamp),year);if(!Number.isFinite(settings.spending)||settings.spending<0)throw Error('Enter nonnegative spending.');return settings.spending;}
export function rampIncome(settings,year){return curveAt(curveValues({...rampDefaults,...settings}),year);}
export function rampPeriods(settings){
 const s={...rampDefaults,...settings},income=curveValues(s),spending=s.spendingRamp?.enabled?curveValues(s.spendingRamp):null;
 if(!spending&&(!Number.isFinite(s.spending)||s.spending<0))throw Error('Enter nonnegative spending.');
 const duration=rampDuration(s),netAt=y=>curveAt(income,y)-(spending?curveAt(spending,y):s.spending);
 // Preserve the original compact steady-income representation for existing plans.
 const periods=!s.custom&&!spending?[{action:'ramp',amount:netAt(0),endAmount:netAt(duration),years:duration}]:Array.from({length:duration},(_,i)=>({action:'ramp',amount:netAt(i),endAmount:netAt(i+1),years:1}));
 const net=netAt(duration);periods.push({action:net>0?'contribute':net<0?'withdraw':'even',amount:Math.abs(net),years:null});return periods;
}
export function rampCoverage(settings){const periods=rampPeriods(settings);let start=0;for(const p of periods){if(p.action!=='ramp')break;if(p.amount>=0)return start;if(p.endAmount>=0)return start-p.amount*p.years/(p.endAmount-p.amount);start+=p.years;}return null;}
export function rampRetirementAt(settings,fiAt=null){
 const mode=settings.retirementMode||'fi';
 if(mode==='never')return null;
 if(mode==='fi')return fiAt;
 if(mode!=='date'||!Number.isInteger(settings.retirementYears)||settings.retirementYears<0||settings.retirementYears>100)throw Error('Choose a work-income stop date from 0 to 100 whole years from now.');
 return settings.retirementYears;
}
export function projectRamp(plan,settings,options={}){
 const retirementAt=rampRetirementAt(settings,options.retirementAt??null);
 return projectGap({...plan,adjustWithdrawals:true,cashStrategy:settings.cashStrategy||'first'},rampPeriods(settings),{...options,retirementAt});
}

// Shape is a bounded power curve sampled at each annual endpoint.
export function shapedRampIncomes(start,end,years,shape=0){
 if(!Number.isInteger(years)||years<1||years>50||![start,end,shape].every(Number.isFinite)||start<0||end<0||Math.abs(shape)>1)throw Error('Invalid ramp shape inputs.');
 const exponent=4**shape;
 return Array.from({length:years+1},(_,i)=>i===0?start:i===years?end:Math.round(start+(end-start)*(i/years)**exponent));
}

/** Solve one amount; preserve the ramp duration and relative income shape. */
export function solveRamp(plan,settings){
 const {mode,deadline}=settings;
 if(!['income','spending'].includes(mode))throw Error('Choose income or spending to calculate.');
 if(!Number.isInteger(deadline)||deadline<1||deadline>100)throw Error('Choose an FI deadline from 1 to 100 whole years.');
 const original={...settings};
 if(mode==='spending'){
  original.spending=0;
  if(settings.spendingRamp?.enabled)original.spendingRamp={...settings.spendingRamp,endIncome:0,custom:false,shape:0};
 }
 if(mode==='income')original.endIncome=original.custom&&original.incomes?.length?original.incomes.at(-1):Number.isFinite(original.endIncome)?original.endIncome:Math.max(1,original.startIncome+1);
 rampPeriods(original);
 const values=original.custom?original.incomes:shapedRampIncomes(original.startIncome,original.endIncome,original.years,original.shape||0);
 const span=values.at(-1)-values[0];
 const weights=values.map((value,i)=>Math.abs(span)>1e-9?(value-values[0])/span:i/original.years);
 if(mode==='income'&&weights.some(w=>w<0||w>1))throw Error('To solve income, use a ramp with yearly amounts between its starting and ending income.');
 const spendingCurve=settings.spendingRamp?.enabled?settings.spendingRamp:null;
 const spendingValues=spendingCurve?curveValues(spendingCurve):null;
 const spendingSpan=spendingValues?spendingValues.at(-1)-spendingValues[0]:0;
 const spendingWeights=spendingValues?.map((v,i)=>Math.abs(spendingSpan)>1e-9?(v-spendingValues[0])/spendingSpan:i/spendingCurve.years);
 if(mode==='spending'&&spendingWeights?.some(w=>w<0||w>1))throw Error('To solve spending, use yearly amounts between starting and ending spending.');
 const run=amount=>{
  const adjusted=mode==='spending'?{...original,spending:amount}:{...original,endIncome:amount,custom:true,incomes:weights.map(w=>original.startIncome+(amount-original.startIncome)*w)};
  if(mode==='spending'&&spendingCurve)adjusted.spendingRamp={...spendingCurve,endIncome:amount,custom:true,incomes:spendingWeights.map(w=>spendingValues[0]+(amount-spendingValues[0])*w)};
  return {settings:adjusted,projection:projectRamp(plan,adjusted,{maxYears:deadline,stopAtGoal:false})};
 };
 const meets=r=>r.projection.shortfall===null&&r.projection.rows.at(-1).total>=r.projection.target-1e-7;
 let lo=0,hi=Math.max(1000,original.spending||0,original.endIncome||0);
 const zero=run(0);
 if(mode==='income'&&meets(zero))return {amount:0,...zero};
 if(mode==='spending'&&!meets(zero))throw Error(spendingCurve?'Even zero ending spending cannot meet this FI deadline. Adjust starting spending, income or deadline.':'Even zero spending cannot meet this FI deadline. Adjust your income ramp or deadline.');
 for(let i=0;i<50&&(mode==='income'?!meets(run(hi)):meets(run(hi)));i++)hi*=2;
 if(mode==='income'&&!meets(run(hi)))throw Error('This income ramp cannot fund the plan. Check expenses before income begins.');
 if(mode==='spending'&&meets(run(hi)))throw Error('No finite spending limit was found.');
 for(let i=0;i<65;i++){const mid=(lo+hi)/2,ok=meets(run(mid));if(mode==='income'?!ok:ok)lo=mid;else hi=mid;}
 const amount=mode==='income'?Math.ceil(hi*100)/100:Math.floor(lo*100)/100;
 return {amount,...run(amount)};
}
