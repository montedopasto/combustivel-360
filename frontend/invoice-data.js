import {formatPlate} from './plate-format.js';
export const validPlate=p=>/^(?:[A-Z]{2}\d{4}|\d{4}[A-Z]{2}|\d{2}[A-Z]{2}\d{2}|[A-Z]{2}\d{2}[A-Z]{2})$/.test(String(p).replace(/-/g,''));
export function consensus(values){const counts=new Map();values.filter(Boolean).forEach(v=>counts.set(v,(counts.get(v)||0)+1));return [...counts].sort((a,b)=>b[1]-a[1]);}
export function prepareInvoice(rows,vehicles=[]){
 const known=new Set(vehicles.map(v=>formatPlate(v.plate)).filter(validPlate));
 const votes=consensus(rows.flatMap(r=>r.dates||[r.date]).filter(Boolean).map(d=>d.slice(0,7)));
 const month=votes[0]?.[0];
 if(!month)return {lines:[],unknown:rows.map(r=>({...r,reason:'Não foi possível ler a data.'})),start:'',end:''};
 const [year,m]=month.split('-').map(Number),start=month+'-01',end=new Date(Date.UTC(year,m,0)).toISOString().slice(0,10),lines=[],unknown=[];
 for(const row of rows){
  const dates=consensus(row.dates||[row.date]),plates=consensus((row.plates||[row.plate]).map(formatPlate).filter(validPlate));
  const knownCandidates=plates.filter(([p])=>known.has(p));
  // No fuzzy matching: a complete plate must actually have been read.
  const selected=knownCandidates.length===1&&knownCandidates[0][1]>=2?knownCandidates[0]:plates.length===1&&plates[0][1]>=3&&formatPlate(row.secondaryPlate)===plates[0][0]?plates[0]:null;
  const date=dates[0]?.[0],plate=selected?.[0];
  if(!date||dates[0][1]<2||date<start||date>end||!plate){unknown.push({...row,date:date||'',plate:plate||'',reason:!date||dates[0][1]<2?'Data sem leitura consistente.':date<start||date>end?'Data fora do período reconhecido.':'Matrícula sem leitura consistente.'});continue;}
  lines.push({date,plate,document:row.document||'',page:row.page,y:row.y});
 }
 return {start,end,lines,unknown};
}
