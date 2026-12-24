/* Integer-cent ledger. Dates are ISO local calendar dates. */
(function(root){
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const parse=s=>new Date(s+'T12:00:00');
const addMonth=(s,n)=>{let d=parse(s),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return iso(d)};
// Local calendar dates avoid shifting a weekly series when daylight saving changes.
function repeatDate(date,repeat,index){
 if(repeat==='monthly'||repeat==='installments')return addMonth(date,index);
 if(repeat!=='daily'&&repeat!=='weekly')return date;
 const d=parse(date);
 d.setDate(d.getDate()+index*(repeat==='weekly'?7:1));
 return iso(d);
}
function repeatCount(date,repeat,until){
 if(!until||until<date)return 0;
 if(repeat==='daily'||repeat==='weekly'){
  // UTC day numbers express calendar distance independently of local time offsets.
  // Some month views pass the 31st as a sentinel even in shorter months.
  const dayIndex=s=>Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))/86400000;
  const days=dayIndex(until)-dayIndex(date);
  return 1+Math.floor(days/(repeat==='weekly'?7:1));
 }
 if(repeat==='monthly'||repeat==='installments'){
  const months=(+until.slice(0,4)- +date.slice(0,4))*12+(+until.slice(5,7)- +date.slice(5,7));
  return months+(addMonth(date,months)<=until?1:0);
 }
 return 1;
}
function occurrences(state,end){
 const out=[],paid=new Set(state.paid);
 for(const t of state.entries){
  const stop=t.until&&t.until<end?t.until:end;
  if(t.date>stop)continue;
  const count=t.repeat==='installments'?t.count:repeatCount(t.date,t.repeat,stop);
  const card=state.cards.find(c=>c.id===t.card);
  for(let i=0;i<count;i++){
   const date=repeatDate(t.date,t.repeat,i);
   if(date>stop)break;
   const amount=t.repeat==='installments'?Math.floor(t.amount/t.count)+(i<t.amount%t.count?1:0):t.amount;
   let due=date;
   if(card){let d=parse(date),cycle=d.getDate()>=card.close?1:0;d.setDate(1);d.setMonth(d.getMonth()+cycle);if(card.due<=card.close)d.setMonth(d.getMonth()+1);d.setDate(Math.min(card.due,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));due=iso(d);}
   out.push({...t,date,due,amount,key:t.id+':'+i,index:i,label:t.repeat==='installments'?`${t.name} · ${i+1}/${t.count}`:t.name,paid:paid.has(t.id+':'+i)});
  }
 }
 return out.sort((a,b)=>a.due.localeCompare(b.due));
}
// A rolling window of twelve calendar months, including the reference month.
// Keep the ledger intact: longer installments become visible as the window advances.
function forecastEnd(reference=iso(new Date())){
 return repeatDate(addMonth(reference.slice(0,7)+'-01',12),'daily',-1);
}
function balance(state,day,actual=false,reference=iso(new Date())){
 const limit=forecastEnd(reference);
 const cutoff=day>limit?limit:day;
 return state.accounts.reduce((s,a)=>s+a.balance,0)+occurrences(state,cutoff)
  .filter(t=>t.due>=state.start&&t.due<=cutoff&&(!actual||t.paid))
  .reduce((s,t)=>s+(t.type==='income'?t.amount:-t.amount),0);
}
// An estimate expires when its local calendar day starts. Recorded items remain.
function dailyEstimate(day,reference,amount){return day>reference?amount:0}
function horizon(state,start,months=6,daily=0,extra=[],reference=iso(new Date())){
 const limit=forecastEnd(reference);
 if(start>limit||!Number.isInteger(Number(months))||months<0||iso(parse(start))!==start)return [];
 const requested=months>=12?forecastEnd(start):addMonth(start,Number(months));
 const end=requested>limit?limit:requested;
 const date=parse(start),points=[],net=new Map();
 let value=balance(state,repeatDate(start,'daily',-1),false,reference);
 // Group by due date once. A purchase in the last month may close on a later invoice.
 for(const t of occurrences({...state,entries:[...state.entries,...extra]},end)){
  if(t.due<state.start||t.due<start||t.due>end)continue;
  net.set(t.due,(net.get(t.due)||0)+(t.type==='income'?t.amount:-t.amount));
 }
 for(let day=iso(date);day<=end;day=iso(date)){
  value+=(net.get(day)||0)-dailyEstimate(day,reference,daily);
  points.push({date:day,value});
  date.setDate(date.getDate()+1);
 }
 return points;
}
const api={iso,parse,addMonth,repeatDate,repeatCount,occurrences,forecastEnd,balance,dailyEstimate,horizon};if(typeof module!=='undefined')module.exports=api;else root.Finance=api;
})(typeof window==='undefined'?globalThis:window);
