import {createInvoicePdf,invoiceMarks} from './invoice-pdf.js?v=fatura4';
import {prepareInvoice} from './invoice-data.js?v=fatura4';
import {readGuideLine} from './guia-ocr.js?v=fatura3';
import {formatPlate} from './plate-format.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function quantity(text){let s=String(text).trim();if(/^\d{1,3}(,\d{3})+\.\d{1,3}$/.test(s))s=s.replace(/,/g,'');else if(/^\d{1,3}(\.\d{3})+,\d{1,3}$/.test(s))s=s.replace(/\./g,'').replace(',','.');else if(/^\d+[, .]\d{1,3}$/.test(s))s=s.replace(',','.');else if(!/^\d+$/.test(s))return '';const n=Number(s);return n>0?n:'';}
export function dateValue(s){const m=String(s).replace(/[~–—]/g,'-').match(/\b(20\d{2})[-/]([01]\d)[-/]([0-3]\d)/);if(!m)return '';const v=m[1]+'-'+m[2]+'-'+m[3];const d=new Date(v+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v?v:'';}
let engine;
async function tesseract(){if(window.Tesseract)return window.Tesseract;if(!engine)engine=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';s.onload=()=>resolve(window.Tesseract);s.onerror=()=>reject(Error('Não foi possível carregar a leitura.'));document.head.append(s);});return engine;}
// Crop each cell along the measured row slope, then trim blank margins.
export function trimCell(canvas){
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),{data}=ctx.getImageData(0,0,canvas.width,canvas.height);
 let left=canvas.width,right=0,top=canvas.height,bottom=0;
 for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
  const i=(y*canvas.width+x)*4;if(data[i]+data[i+1]+data[i+2]<480){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 }
 if(right<=left||bottom<=top)return canvas;
 const out=document.createElement('canvas');out.width=right-left+1;out.height=bottom-top+1;out.getContext('2d').drawImage(canvas,left,top,out.width,out.height,0,0,out.width,out.height);return out;
}
async function readPage(page,worker,signal){
 const viewport=page.getViewport({scale:3}),canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height;await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
 const columns=[];
 await worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:''});
 for(const [x,width] of [[.025,.16],[.825,.17]]){
  const crop=document.createElement('canvas');crop.width=Math.round(canvas.width*width);crop.height=Math.round(canvas.height*.61);
  crop.getContext('2d').drawImage(canvas,canvas.width*x,canvas.height*.34,canvas.width*width,canvas.height*.61,0,0,crop.width,crop.height);
  const {data}=await worker.recognize(crop,{}, {text:true,blocks:true});
  columns.push((data.blocks||[]).flatMap(b=>b.paragraphs||[]).flatMap(p=>p.lines||[]).map(l=>({text:l.text.trim(),y:(l.bbox.y0+l.bbox.y1)/2})));
  crop.width=0;
 }
 const nearest=(col,y)=>col.reduce((a,b)=>Math.abs(b.y-y)<Math.abs((a?.y??Infinity)-y)?b:a,null),rows=[];
 for(const d of columns[1]){
  signal.throwIfAborted();if(!/[A-Z][A-Z ]*.*\d{6}/i.test(d.text.replace(/\//g,'')))continue;
  const left=nearest(columns[0].filter(l=>/\d{2}/.test(l.text)),d.y),offset=left&&Math.abs(left.y-d.y)<35?left.y-d.y:0;
  const values=[];let secondaryPlate='';
  for(const [x,width] of [[.035,.10],[.223,.085]]){
   const cell=document.createElement('canvas'),height=Math.max(26,Math.round(canvas.height*.015));cell.width=Math.round(canvas.width*width);cell.height=height;
   const y=canvas.height*.34+d.y+offset*(.9-x)/.875-height/2;
   cell.getContext('2d').drawImage(canvas,canvas.width*x,y,canvas.width*width,height,0,0,cell.width,height);
   const trimmed=trimCell(cell),texts=await readGuideLine(trimmed,'invoice',signal);values.push(texts);if(x===.223){await worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-'});secondaryPlate=(await worker.recognize(trimmed)).data.text;}trimmed.width=0;cell.width=0;
  }
  rows.push({dates:values[0].map(dateValue).filter(Boolean),plates:values[1],secondaryPlate,document:d.text,page:page.pageNumber,y:.34+d.y/canvas.height});
 }
 canvas.width=0;return rows;
}
export function attachInvoice(host,api,vehicles=[]){
 let busy=false,pdfUrl,resultUrl,controller;
 host.innerHTML=`<h2>Conferir fatura</h2><p>Importe o PDF do extrato detalhado Varsul. Receba o próprio PDF com OK ou NÃO OK à frente de cada abastecimento, por matrícula e data. Leituras incertas ficam POR VERIFICAR. O ficheiro é lido neste dispositivo e não fica guardado.</p><input aria-label="Fatura em PDF" type="file" accept="application/pdf,.pdf"><button type="button" data-cancel hidden>Cancelar leitura</button><p role="status" data-status></p><a data-source target="_blank" rel="noopener" hidden>Ver PDF original</a><div data-results></div>`;
 const status=host.querySelector('[data-status]'),results=host.querySelector('[data-results]'),input=host.querySelector('input'),cancel=host.querySelector('[data-cancel]');
 cancel.onclick=()=>controller?.abort();
 const render=async(r,prepared,bytes,fileName,signal)=>{
  status.textContent='A assinalar a conferência no PDF original…';
  const lib=await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');signal.throwIfAborted();
  const output=await createInvoicePdf(bytes,invoiceMarks(prepared,r),lib);signal.throwIfAborted();
  if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl=URL.createObjectURL(new Blob([output],{type:'application/pdf'}));
  const name=fileName.replace(/\.pdf$/i,'')+'-conferencia.pdf';
  results.innerHTML=`<h3>Fatura com a conferência</h3><p><strong>OK</strong>: registado · <strong>NÃO OK</strong>: não registado · <strong>POR VERIFICAR</strong>: leitura incerta.</p><p>${r.matched} OK · ${r.missing} NÃO OK · ${prepared.unknown.length} POR VERIFICAR</p><p>As indicações aparecem na coluna à direita, alinhadas com os abastecimentos do documento original.</p><p><a class="primary" data-download>Descarregar PDF conferido</a> <a data-open target="_blank" rel="noopener">Abrir PDF conferido</a></p><iframe title="PDF da fatura com a conferência" style="width:100%;height:75vh;border:0"></iframe><p>Linhas ilegíveis ficam POR VERIFICAR; linhas que o leitor não detetar ficam sem marca. O documento não foi guardado no servidor e os abastecimentos não foram alterados.</p>`;
  const download=results.querySelector('[data-download]');download.href=resultUrl;download.download=name;results.querySelector('[data-open]').href=resultUrl;results.querySelector('iframe').src=resultUrl;
 };
 input.onchange=async e=>{
  if(busy)return;const file=e.target.files[0];if(!file)return;
  if(file.size>15*1024*1024){status.textContent='Escolha um PDF até 15 MB.';return;}
  if(pdfUrl)URL.revokeObjectURL(pdfUrl);if(resultUrl){URL.revokeObjectURL(resultUrl);resultUrl=null;}pdfUrl=URL.createObjectURL(file);const source=host.querySelector('[data-source]');source.href=pdfUrl;source.hidden=false;
  busy=true;input.disabled=true;cancel.hidden=false;results.innerHTML='';controller=new AbortController();const run=controller,signal=run.signal;let pdf,worker;
  const aborted=new Promise((_,reject)=>signal.addEventListener('abort',()=>{void worker?.terminate().catch(()=>{});reject(Error('Leitura cancelada. Volte a escolher o PDF para tentar novamente.'));},{once:true}));
  const timer=setTimeout(()=>run.abort(),300000);
  const work=async()=>{
   status.textContent='A preparar a leitura da fatura…';
   const lib=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');signal.throwIfAborted();
   lib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';const originalBytes=new Uint8Array(await file.arrayBuffer());pdf=await lib.getDocument({data:originalBytes.slice()}).promise;
   if(pdf.numPages>10)throw Error('Importe até 10 páginas de cada vez.');const T=await tesseract();worker=await T.createWorker('eng').then(w=>{if(signal.aborted){void w.terminate();throw Error('Leitura cancelada.');}return w;});signal.throwIfAborted();let rows=[];
   for(let p=1;p<=pdf.numPages;p++){signal.throwIfAborted();status.textContent='A ler página '+p+' de '+pdf.numPages+'…';const page=await pdf.getPage(p);rows.push(...await readPage(page,worker,signal));page.cleanup();}
   if(!rows.length)throw Error('Não foi possível reconhecer abastecimentos neste PDF. Nenhum resultado de conferência foi produzido.');
   if(rows.length>150)throw Error('Importe até 150 abastecimentos de cada vez.');
   const prepared=prepareInvoice(rows,vehicles);signal.throwIfAborted();status.textContent='A comparar com os abastecimentos registados…';
   const r=prepared.lines.length?await api.call('invoiceReconcile',{start:prepared.start,end:prepared.end,lines:prepared.lines}):{matched:0,missing:0,results:[]};signal.throwIfAborted();
   await render(r,prepared,originalBytes,file.name,signal);status.textContent=prepared.unknown.length?'Conferência parcial: existem linhas que não foi possível verificar.':'PDF conferido pronto. Pode abrir ou descarregar.';
  };
  try{await Promise.race([work(),aborted]);}catch(err){status.textContent=signal.aborted?'Leitura cancelada. Pode voltar a escolher o PDF.':err.message;}
  finally{clearTimeout(timer);await worker?.terminate().catch(()=>{});await pdf?.destroy().catch(()=>{});busy=false;input.disabled=false;cancel.hidden=true;e.target.value='';}
 };
 const observer=new MutationObserver(()=>{if(!host.isConnected){controller?.abort();if(pdfUrl)URL.revokeObjectURL(pdfUrl);if(resultUrl)URL.revokeObjectURL(resultUrl);observer.disconnect();}});observer.observe(host.parentNode,{childList:true});
}
