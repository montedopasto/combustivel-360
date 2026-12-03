/* Read-only invoice reconciliation. No movements, balances or invoice images are stored. */
function invoiceReconcile_(p){
 const start=dateInput_(p.start),end=dateInput_(p.end);
 assert_(start<=end,'Período inválido.');
 assert_(Array.isArray(p.lines)&&p.lines.length>0&&p.lines.length<=150,'Confirme entre 1 e 150 linhas da fatura.');
 const lines=p.lines.map((r,i)=>{const date=dateInput_(r.date),plate=plate_(r.plate),litresMl=amount_(r.litres);assert_(date>=start&&date<=end,'Há linhas fora do período escolhido.');assert_(/^(?:[A-Z]{2}\d{4}|\d{4}[A-Z]{2}|\d{2}[A-Z]{2}\d{2}|[A-Z]{2}\d{2}[A-Z]{2})$/.test(plate.replace(/-/g,'')),'Matrícula inválida na linha '+(i+1)+'.');return {line:i+1,date,plate,litresMl,document:text_(r.document,80)};});
 const app=externalReport_({start,end}).rows.map(r=>({...r,plate:plate_(r.plate||'')})),used=new Set(),counts={};
 lines.forEach(r=>{const key=r.document?'doc:'+r.document:'row:'+r.date+':'+r.plate+':'+r.litresMl;counts[key]=(counts[key]||0)+1;});
 const results=lines.map(r=>{
  const key=r.document?'doc:'+r.document:'row:'+r.date+':'+r.plate+':'+r.litresMl;
  if(counts[key]>1)return {invoice:r,status:'Rever repetição na fatura'};
  const candidates=app.filter(a=>!used.has(a.id)&&a.date===r.date&&a.plate===r.plate);
  const exact=candidates.filter(a=>a.litresMl===r.litresMl);
  if(exact.length>1)return {invoice:r,status:'Rever repetição na aplicação'};
  if(exact.length===1){used.add(exact[0].id);return {invoice:r,record:exact[0],status:'Confere',differenceMl:0};}
  // Only compare unequal amounts when the remaining pairing is unambiguous.
  const peers=lines.filter(x=>x.date===r.date&&x.plate===r.plate&&x!==r);
  if(candidates.length===1&&!peers.length){used.add(candidates[0].id);return {invoice:r,record:candidates[0],status:'Litros diferentes',differenceMl:r.litresMl-(candidates[0].litresMl||0)};}
  return {invoice:r,status:candidates.length?'Correspondência ambígua':'Falta na aplicação'};
 });
 app.filter(a=>!used.has(a.id)).forEach(record=>results.push({record,status:'Sem correspondência confirmada na fatura'}));
 return {start,end,issuedAt:new Date().toISOString(),results,invoiceLitres:lines.reduce((s,r)=>s+r.litresMl,0)/1000,appLitres:app.reduce((s,r)=>s+(r.litresMl||0),0)/1000,matched:results.filter(r=>r.status==='Confere').length};
}
