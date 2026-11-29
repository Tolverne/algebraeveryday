import type { InkRow, Question } from '../../contracts/src/index.ts';
import { INK_WIDTH, strokePath } from './index.ts';
const escapeXml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]??c));
export function exportDraft(question:Question,rows:readonly InkRow[],capturedAt:string) {
  return {format:'algebra-everyday-ink-sample',version:1,status:'unmarked',capturedAt,question,rows};
}
export function exportSvg(question:Question,rows:readonly InkRow[]):string {
  const width=Math.max(800,...rows.map(r=>r.width))+48;
  const height=110+rows.reduce((sum,r)=>sum+r.height+22,0);
  let y=90;
  const parts=['<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">','<rect width="100%" height="100%" fill="white"/>','<text x="24" y="30" font-family="sans-serif" font-size="16" fill="#486254">ALGEBRA EVERYDAY · UNMARKED WORK</text>','<text x="24" y="65" font-family="sans-serif" font-size="26" fill="#172a25">'+escapeXml(question.prompt)+'</text>'];
  for(const [i,r] of rows.entries()){
    parts.push('<g transform="translate(24 '+y+')" data-row-id="'+escapeXml(r.id)+'">','<rect width="'+r.width+'" height="'+r.height+'" rx="8" fill="white" stroke="#ccd8d1"/>','<text x="10" y="19" font-family="sans-serif" font-size="12" fill="#7b8982">'+(i+1)+'</text>');
    for(const s of r.strokes){
      if(!s.points.length) continue;
      const attrs=' data-stroke-id="'+escapeXml(s.id)+'"';
      if(s.points.length===1) parts.push('<circle'+attrs+' cx="'+s.points[0].x+'" cy="'+s.points[0].y+'" r="'+INK_WIDTH/2+'" fill="#192d27"/>');
      else parts.push('<path'+attrs+' d="'+strokePath(s)+'" fill="none" stroke="#192d27" stroke-width="'+INK_WIDTH+'" stroke-linecap="round" stroke-linejoin="round"/>');
    }
    parts.push('</g>'); y+=r.height+22;
  }
  return parts.join('')+'</svg>';
}
