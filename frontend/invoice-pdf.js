// The imported PDF stays local. A copy receives an adjacent result column;
// the source contents are embedded unchanged and never painted over.
export function invoiceMarks(prepared,result){
 const marks=[];
 for(const row of result.results||[]){
  if(!row.invoice)continue;
  const source=prepared.lines[row.invoice.line-1];
  if(!source)continue;
  marks.push({...source,label:row.missing?'NÃO OK':'OK',kind:row.missing?'missing':'ok'});
 }
 for(const source of prepared.unknown)marks.push({...source,label:'POR VERIFICAR',kind:'unknown'});
 return marks;
}
export function rowPosition(height,y){return height*(1-Math.max(0,Math.min(1,Number(y))));}
export async function createInvoicePdf(bytes,marks,lib,issuedAt=new Date()){
 const {PDFDocument,StandardFonts,rgb,degrees}=lib;
 const source=await PDFDocument.load(bytes),out=await PDFDocument.create();
 const regular=await out.embedFont(StandardFonts.Helvetica),bold=await out.embedFont(StandardFonts.HelveticaBold);
 const palette={ok:rgb(.12,.43,.24),missing:rgb(.7,.12,.1),unknown:rgb(.48,.33,.06)};
 const embedded=await out.embedPages(source.getPages());
 let marked=0;
 for(let i=0;i<embedded.length;i++){
  const original=source.getPage(i),embed=embedded[i],rotation=((original.getRotation().angle%360)+360)%360;
  const sideways=rotation===90||rotation===270;
  const width=sideways?embed.height:embed.width,height=sideways?embed.width:embed.height;
  const gutter=150,header=46,page=out.addPage([width+gutter,height+header]);
  const placement=rotation===90?{x:0,y:embed.width,rotate:degrees(-90)}:rotation===180?{x:embed.width,y:embed.height,rotate:degrees(180)}:rotation===270?{x:embed.height,y:0,rotate:degrees(90)}:{x:0,y:0};
  page.drawPage(embed,placement);
  page.drawText('COMBUSTÍVEL 360 | Monte do Pasto',{x:14,y:height+30,size:10,font:bold,color:rgb(.1,.18,.13)});
  const date=issuedAt.toLocaleString('pt-PT',{timeZone:'Europe/Lisbon'});
  page.drawText('Conferência por matrícula e data | '+date+' | Página '+(i+1),{x:14,y:height+15,size:7,font:regular});
  page.drawRectangle({x:width,y:0,width:gutter,height,color:rgb(.96,.97,.96)});
  page.drawLine({start:{x:width,y:0},end:{x:width,y:height},color:rgb(.7,.75,.7),thickness:.5});
  page.drawText('CONFERÊNCIA',{x:width+10,y:height-16,size:10,font:bold});
  page.drawText('OK = registado',{x:width+10,y:height-31,size:8,font:regular,color:palette.ok});
  page.drawText('NÃO OK = não registado',{x:width+10,y:height-44,size:8,font:regular,color:palette.missing});
  page.drawText('POR VERIFICAR = leitura incerta',{x:width+10,y:height-57,size:7,font:regular,color:palette.unknown});
  const current=marks.filter(m=>m.page===i+1&&Number.isFinite(m.y)&&m.y>.08&&m.y<.98).sort((a,b)=>a.y-b.y);
  for(const mark of current){
   const y=rowPosition(height,mark.y),color=palette[mark.kind]||palette.unknown;
   page.drawLine({start:{x:width-4,y},end:{x:width+9,y},color,thickness:.6});
   page.drawCircle({x:width+12,y,size:2,color});
   page.drawText(mark.label,{x:width+20,y:y-3,size:8,font:bold,color});marked++;
  }
  if(!current.length)page.drawText('Sem linhas de detalhe reconhecidas',{x:width+10,y:height-82,size:7,font:regular});
  page.drawText('Assinaladas: '+current.length+' linhas',{x:width+10,y:22,size:7,font:regular});
  page.drawText('Linhas não detetadas ficam sem marca.',{x:width+10,y:11,size:6.5,font:regular});
 }
 if(marked!==marks.length)throw Error('Não foi possível posicionar todas as indicações no PDF.');
 out.setTitle('COMBUSTÍVEL 360 - Conferência da fatura');out.setAuthor('Monte do Pasto');
 out.setSubject('OK: registado; NÃO OK: não registado; POR VERIFICAR: leitura incerta.');
 return out.save();
}
