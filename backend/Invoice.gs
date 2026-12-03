/* Read-only invoice reconciliation. No movements, balances or invoice images are stored. */
function invoiceReconcile_(p){
 const start=dateInput_(p.start),end=dateInput_(p.end);
 assert_(start<=end,'Período inválido.');
 assert_(Array.isArray(p.lines)&&p.lines.length>0&&p.lines.length<=150,'Confirme entre 1 e 150 linhas da fatura.');
 const lines=p.lines.map((r,i)=>{const date=dateInput_(r.date),plate=plate_(r.plate),litresMl=r.litres===''||r.litres==null?null:amount_(r.litres);assert_(date>=start&&date<=end,'Há linhas fora do período escolhido.');assert_(/^(?:[A-Z]{2}\d{4}|\d{4}[A-Z]{2}|\d{2}[A-Z]{2}\d{2}|[A-Z]{2}\d{2}[A-Z]{2})$/.test(plate.replace(/-/g,'')),'Matrícula inválida na linha '+(i+1)+'.');return {line:i+1,date,plate,litresMl,document:text_(r.document,80)};});
 const app=externalReport_({start,end}).rows.map(r=>({...r,plate:plate_(r.plate||'')})),used=new Set();
 // One application record can satisfy one invoice line, using date and plate only.
 // Multiple refuellings on the same day are checked by their occurrence count.
 const groups=new Map();
 const group=r=>{const key=r.date+':'+r.plate;if(!groups.has(key))groups.set(key,{date:r.date,plate:r.plate,invoiceCount:0,appCount:0});return groups.get(key);};
 lines.forEach(r=>group(r).invoiceCount++);app.forEach(r=>group(r).appCount++);
 const results=lines.map(r=>{
  const record=app.find(a=>!used.has(a.id)&&a.date===r.date&&a.plate===r.plate);
  if(!record)return {invoice:r,status:'Não registado na aplicação',missing:true};
  used.add(record.id);
  return {invoice:r,record,status:'Registado',missing:false};
 });
 app.filter(a=>!used.has(a.id)).forEach(record=>results.push({record,status:'Registado sem linha correspondente na fatura',missing:false}));
 return {start,end,issuedAt:new Date().toISOString(),results,groups:Array.from(groups.values()).map(g=>({...g,missing:Math.max(0,g.invoiceCount-g.appCount),extra:Math.max(0,g.appCount-g.invoiceCount)})),invoiceLitres:lines.reduce((s,r)=>s+(r.litresMl||0),0)/1000,appLitres:app.reduce((s,r)=>s+(r.litresMl||0),0)/1000,matched:used.size,missing:results.filter(r=>r.missing).length,extra:app.length-used.size};
}
