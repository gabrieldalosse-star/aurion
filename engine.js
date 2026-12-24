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
function balance(state,day,actual=false){return state.accounts.reduce((s,a)=>s+a.balance,0)+occurrences(state,day).filter(t=>t.due>=state.start&&t.due<=day&&(!actual||t.paid)).reduce((s,t)=>s+(t.type==='income'?t.amount:-t.amount),0)}
function horizon(state,start,months=6,daily=0,extra=[]){let date=parse(start),end=addMonth(start,months),all=occurrences({...state,entries:[...state.entries,...extra]},end),v=balance(state,iso(new Date(date.getFullYear(),date.getMonth(),date.getDate()-1))),points=[];for(let i=0;i<370;i++){let day=iso(date);if(day>end)break;v+=all.filter(t=>t.due===day&&t.due>=state.start).reduce((s,t)=>s+(t.type==='income'?t.amount:-t.amount),0)-daily;points.push({date:day,value:v});date.setDate(date.getDate()+1)}return points}
const api={iso,parse,addMonth,repeatDate,repeatCount,occurrences,balance,horizon};if(typeof module!=='undefined')module.exports=api;else root.Finance=api;
})(typeof window==='undefined'?globalThis:window);
