import {readGuideLine} from './guia-ocr.js?v=fatura1';
import {formatPlate} from './plate-format.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function quantity(text){let s=String(text).trim();if(/^\d{1,3}(,\d{3})+\.\d{1,3}$/.test(s))s=s.replace(/,/g,'');else if(/^\d{1,3}(\.\d{3})+,\d{1,3}$/.test(s))s=s.replace(/\./g,'').replace(',','.');else if(/^\d+[, .]\d{1,3}$/.test(s))s=s.replace(',','.');else if(!/^\d+$/.test(s))return '';const n=Number(s);return n>0?n:'';}
export function dateValue(s){const m=String(s).match(/\b(20\d{2})[-/]([01]\d)[-/]([0-3]\d)/);if(!m)return '';const v=m[1]+'-'+m[2]+'-'+m[3];const d=new Date(v+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v?v:'';}
let engine;
async function tesseract(){if(window.Tesseract)return window.Tesseract;if(!engine)engine=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';s.onload=()=>resolve(window.Tesseract);s.onerror=()=>reject(Error('Não foi possível carregar a leitura.'));document.head.append(s);});return engine;}
// The supplier statement uses fixed columns. Read them separately so unit prices
// and amounts cannot be mistaken for litres. Uncertain cells remain for review.
async function readPage(page,worker,signal){
 const viewport=page.getViewport({scale:3}),canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height;await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
 const columns=[];
 for(const [x,width] of [[.025,.16],[.825,.17]]){
  const crop=document.createElement('canvas');crop.width=Math.round(canvas.width*width);crop.height=Math.round(canvas.height*.61);
  crop.getContext('2d').drawImage(canvas,canvas.width*x,canvas.height*.34,canvas.width*width,canvas.height*.61,0,0,crop.width,crop.height);
  const {data}=await worker.recognize(crop,{}, {text:true,blocks:true});
  columns.push((data.blocks||[]).flatMap(b=>b.paragraphs||[]).flatMap(p=>p.lines||[]).map(l=>({text:l.text.trim(),y:(l.bbox.y0+l.bbox.y1)/2,confidence:l.confidence})));
  crop.width=0;
 }
 const nearest=(col,y)=>col.reduce((a,b)=>Math.abs(b.y-y)<Math.abs((a?.y??Infinity)-y)?b:a,null);
 const rows=[];
 for(const d of columns[1]){
  if(!/[A-Z][A-Z ]*.*\d{6}/i.test(d.text.replace(/\//g,'')))continue;
  const left=nearest(columns[0].filter(l=>/\d{2}/.test(l.text)),d.y);const offset=left&&Math.abs(left.y-d.y)<35?left.y-d.y:0;
  const values=[];
  for(const [x,width] of [[.025,.155],[.225,.085],[.74,.085]]){
   const cell=document.createElement('canvas'),height=Math.max(26,Math.round(canvas.height*.015));
   cell.width=Math.round(canvas.width*width);cell.height=height;
   const y=canvas.height*.34+d.y+offset*(.9-x)/.875-height/2;
   cell.getContext('2d').drawImage(canvas,canvas.width*x,y,canvas.width*width,height,0,0,cell.width,height);
   const text=await readGuideLine(cell,'invoice',signal);values.push(text[0]||'');cell.width=0;
  }
  rows.push({date:dateValue(values[0]),plate:formatPlate(values[1]),litres:quantity(values[2]),document:d.text,page:page.pageNumber});
 }
 canvas.width=0;return rows;
}
export function attachInvoice(host,api){
 let rows=[],busy=false,pdfUrl; const abort=new AbortController();
 host.innerHTML=`<h2>Importar fatura para conferência</h2><p>Escolha o extrato detalhado da Varsul em PDF. A leitura é feita neste dispositivo; o ficheiro não é guardado nem enviado. A conferência procura cada abastecimento pela matrícula e pela data e assinala os que não estão registados. Os litros não determinam a correspondência.</p><input aria-label="Fatura em PDF" type="file" accept="application/pdf,.pdf"><p role="status" data-status></p><a data-source target="_blank" rel="noopener" hidden>Ver PDF original</a><div data-review></div><div data-results></div>`;
 const status=host.querySelector('[data-status]'),review=host.querySelector('[data-review]'),results=host.querySelector('[data-results]');
 const show=()=>{review.innerHTML=`<p><strong>Revisão obrigatória:</strong> compare o número de linhas e o total com o extrato. A leitura pode omitir ou interpretar mal dados. Retire linhas de totais e duplicados.</p><label>Início do período<input type="date" name="start" required></label><label>Fim do período<input type="date" name="end" required></label><div class="table-wrap"><table><thead><tr><th>Página</th><th>Data</th><th>Matrícula</th><th>Litros (opcional)</th><th>Documento</th><th></th></tr></thead><tbody>${rows.map((r,i)=>`<tr data-row="${i}"><td>${r.page||'Manual'}</td>${[['date','date'],['plate','text'],['litres','number'],['document','text']].map(([key,type])=>`<td><input aria-label="${key}" data-key="${key}" type="${type}" value="${esc(r[key])}" ${key==='litres'?'min="0.001" step="0.001"':''}></td>`).join('')}<td><button type="button" data-remove="${i}">Retirar</button></td></tr>`).join('')}</tbody></table></div><button type="button" data-add>Acrescentar linha</button><label><input type="checkbox" data-confirm>Confirmei as datas e matrículas de todas as linhas da fatura, incluindo eventuais omissões.</label><button type="button" class="primary" data-compare>CONFERIR COM A APLICAÇÃO</button>`;
  const dates=rows.map(r=>r.date).filter(Boolean).sort();if(dates.length){review.querySelector('[name=start]').value=dates[0].slice(0,7)+'-01';const [y,m]=dates.at(-1).split('-').map(Number);review.querySelector('[name=end]').value=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);}
 };
 const collect=()=>{rows=[...review.querySelectorAll('[data-row]')].map(tr=>Object.fromEntries(['date','plate','litres','document'].map(k=>[k,tr.querySelector('[data-key='+k+']').value])));};
 host.querySelector('input[type=file]').onchange=async e=>{
  if(busy)return;const file=e.target.files[0];if(!file)return;if(file.size>15*1024*1024){status.textContent='Escolha um PDF até 15 MB.';return;}if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl=URL.createObjectURL(file);const source=host.querySelector('[data-source]');source.href=pdfUrl;source.hidden=false;busy=true;review.innerHTML='';results.innerHTML='';let pdf,worker;const timeout=setTimeout(()=>{abort.abort();void worker?.terminate();status.textContent='A leitura demorou demasiado. Volte a abrir esta área e tente novamente.';busy=false;},240000);
  try{status.textContent='A preparar a leitura do PDF…';const lib=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';pdf=await lib.getDocument({data:await file.arrayBuffer()}).promise;if(pdf.numPages>10)throw Error('Importe até 10 páginas de cada vez.');const T=await tesseract();worker=await T.createWorker('eng');await worker.setParameters({tessedit_pageseg_mode:'6'});rows=[];
   for(let p=1;p<=pdf.numPages;p++){status.textContent='A ler página '+p+' de '+pdf.numPages+'…';const page=await pdf.getPage(p);rows.push(...await readPage(page,worker,abort.signal));page.cleanup();}
   status.textContent=rows.length+' linhas propostas. A leitura ainda não constitui uma conferência. Reveja o extrato completo.';show();
  }catch(err){status.textContent=err.message;rows=[];show();}finally{clearTimeout(timeout);await worker?.terminate();await pdf?.destroy();busy=false;e.target.value='';}
 };
 review.onclick=async e=>{const b=e.target.closest('button');if(!b||busy)return;
  if(b.hasAttribute('data-remove')){collect();rows.splice(Number(b.dataset.remove),1);show();return;}
  if(b.hasAttribute('data-add')){collect();rows.push({date:'',plate:'',litres:'',document:''});show();return;}
  if(!b.hasAttribute('data-compare'))return;
  if(!review.querySelector('[data-confirm]').checked){status.textContent='Confirme a revisão dos dados da fatura.';return;}
  collect();const start=review.querySelector('[name=start]').value,end=review.querySelector('[name=end]').value;
  if(!start||!end||!rows.length||rows.length>150||rows.some(r=>!r.date||!r.plate)){status.textContent='Preencha datas e matrículas de todas as linhas (máximo 150).';return;}
  busy=true;b.disabled=true;try{status.textContent='A comparar com os registos externos…';const r=await api.call('invoiceReconcile',{start,end,lines:rows});const f=v=>Number(v).toLocaleString('pt-PT',{maximumFractionDigits:3});results.innerHTML=`<h3>Resultado da conferência</h3><p>${esc(r.start)} a ${esc(r.end)} · ${r.matched} registados · <strong>${r.missing} NÃO REGISTADOS</strong> · ${r.extra} registos sem correspondência na fatura</p><p>Comparação por matrícula e data. Cada registo confirma apenas uma linha da fatura.</p><div class="table-wrap"><table><thead><tr><th>Data</th><th>Matrícula</th><th>Fatura (L)</th><th>Aplicação (L)</th><th>Resultado</th></tr></thead><tbody>${[...r.results].sort((a,b)=>Number(b.missing)-Number(a.missing)).map(x=>`<tr ${x.missing?'style="background:#512b22;color:#fff"':''}><td>${esc((x.invoice||x.record).date)}</td><td>${esc((x.invoice||x.record).plate)}</td><td>${x.invoice?.litresMl!=null?f(x.invoice.litresMl/1000):'—'}</td><td>${x.record?.litresMl!=null?f(x.record.litresMl/1000):'—'}</td><td>${esc(x.status)}</td></tr>`).join('')}</tbody></table></div><p>Nenhum abastecimento foi criado ou alterado. As correspondências referem-se aos dados revistos acima.</p>`;status.textContent='Conferência concluída.';}catch(err){status.textContent=err.message;}finally{busy=false;b.disabled=false;}
 };
 review.addEventListener('input',e=>{if(!e.target.hasAttribute('data-confirm'))review.querySelector('[data-confirm]').checked=false;results.innerHTML='';});
}
