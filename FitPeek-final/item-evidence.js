"use strict";
function itemText(root){
  const selectors=".detail_tab_free,.product-description,[itemprop=description],.detail_tab_contents,#prdDetail,.product__description";
  return [...root.querySelectorAll(selectors)].map(el=>{
    const copy=el.cloneNode(true);
    copy.querySelectorAll("script,style,table,img").forEach(n=>n.remove());
    copy.querySelectorAll("br").forEach(n=>n.replaceWith("\n"));
    return copy.textContent;
  }).join("\n").slice(0,50000);
}
function designFrom(copy){
  return {bootcut:/부츠\s*컷|\bboot[- ]?cut\b/i.test(copy),loafers:/loafer|로퍼/i.test(copy),shoulderBag:/shoulder bag|숄더백/i.test(copy),ribHem:/립\s*밑단|립\s*시보리|골지\s*밑단|ribbed hem/i.test(copy),zip:/zip(?:per|[- ]up|\s+hoodie)|지퍼|집업/i.test(copy),hood:/hoodie|hooded|후디|후드/i.test(copy),closeSleeve:/슬림\s*핏|밀착|몸에\s*붙|slim[- ]fit|fitted sleeve|close[- ]fitting|body[- ]hugging/i.test(copy),
    roomySleeve:/벌룬|퍼프|와이드\s*소매|balloon sleeve|puff sleeve|wide sleeve/i.test(copy),
    thick:/두꺼운|도톰|두툼|헤비웨이트|heavyweight|quilted|padded|플리스|fleece|기모|누빔/i.test(copy),
    glossy:/에나멜|새틴|patent leather|satin/i.test(copy),boot:/부츠|\bboots?\b/i.test(copy),pleated:/플리츠|주름치마|pleated/i.test(copy),structuredBag:/토트|박스형|structured|tote/i.test(copy),offShoulder:/오프\s*숄더|off[- ]shoulder/i.test(copy),vHem:/V\s*라인.{0,8}밑단|V[- ]line hem/i.test(copy),
    sleeveLess:/민소매|슬리브리스|sleeveless/i.test(copy), stretch:/스판|elastane|spandex|\bspan\b/i.test(copy),
    fur:/페이크\s*퍼|faux fur|fur coat/i.test(copy),knit:/가디건|카디건|cardigan|니트|knit/i.test(copy)};
}
function inlineMeasurements(text){
  const entries={};
  const fields={length:"총장|length",shoulder:"어깨|shoulder",chest:"가슴|bust|chest",waist:"허리|waist",hip:"힙|hip",sleeveWidth:"소매통|소매 단면|sleeve width|bicep width",sleeve:"소매|sleeve",hem:"밑단|hem",rise:"밑위|rise",width:"가로|width",height:"세로|height",depth:"깊이|depth"};
  for(const m of text.matchAll(/(?:^|\n)\s*(FREE|ONE SIZE|OS|XXL|XL|XS|S|M|L)\s+([^\n]{8,400})/gi)){
    const row={};
    for(const [k,label] of Object.entries(fields)){
      const n=m[2].match(new RegExp("(?:^|[/|,;]\\s*|\\s)(?:"+label+")\\s*(?:width|단면)?\\s*[:：]?\\s*(\\d+(?:\\.\\d+)?)","i"));
      if(n)row[k]=Number(n[1])*(k==="chest"&&Number(n[1])<75?2:1);
    }
    if(Object.keys(row).length>=2)entries[m[1].toUpperCase()]=row;
  }
  return entries;
}
// Sample a clean product view before rectifying it. Record the continuous centre
// panel separately from detached sleeves and discard studio margins.
function itemOutline(rows,foreground,w){
 const l=Math.min(...rows.map(r=>r.left)),r=Math.max(...rows.map(r=>r.right)),width=r-l+1,c=Math.round((l+r)/2);
 const bands=Array.from({length:48},(_,i)=>{
   const row=rows[Math.round(i*(rows.length-1)/47)];
   let a=c,b=c;
   if(foreground(c,row.y)){while(a>row.left&&foreground(a-1,row.y))a--;while(b<row.right&&foreground(b+1,row.y))b++;}
   return {y:row.y,left:row.left,right:row.right,center:Math.max(0,b-a)/width,span:(row.right-row.left+1)/width};
 });
 return {bands,aspect:(rows.at(-1).y-rows[0].y+1)/width};
}
function itemDimensions(style,observed,shape){
 const d={...previewDimensions[style],...observed};
 if(!shape)return d;
 const b=shape.bands;
 if(["outer","tee","shirt","dress"].includes(style)){
   const panel=b.filter(v=>v.center>.18);
   const fraction=panel.length?(panel.at(-1).y-panel[0].y+1)/(b.at(-1).y-b[0].y+1):1;
   if(!observed.length)d.length=Math.max(20,Math.min(155,shape.aspect*fraction*(observed.shoulder||42)/Math.max(.56,b[4].span)));
   if(!observed.hem)d.hem=Math.max(12,(observed.chest||d.chest)/2*(panel.at(-2)?.center||.65)/Math.max(.35,panel[Math.floor(panel.length*.45)]?.center||.7));
 }
 if(style==="shoe"&&!observed.width)d.width=Math.min(16,Math.max(5,d.length/Math.max(1.65,shape.aspect)));
 if(style==="bag"&&!observed.height)d.height=Math.min(65,Math.max(5,d.width*shape.aspect));
 if(style==="skirt"&&!observed.hem)d.hem=d.waist*b[45].span/Math.max(.25,b[2].span);
 if(style==="pants"&&!observed.hem)d.hem=d.hip*b[44].span/Math.max(.4,b[11].span)*.52;
 return d;
}

// Fiber content is evidence of give, not a measured elongation percentage.
function fabricBehavior(material="",design={}){
 const evidence=material.toLowerCase();
 const elastic=/spandex|elastane|lycra|\bspan\b|스판|엘라스테인/.test(evidence)||design.stretch;
 if(elastic)return {kind:"elastic",limit:design.knit?.16:.10};
 if(design.knit)return {kind:"knit",limit:.07};
 if(/woven|직물|denim|데님|leather|가죽/.test(evidence)||design.fur)return {kind:"structured",limit:0};
 return {kind:"unknown",limit:0};
}
function circumferenceFit(body,garment,fabric){
 const ease=garment-body;
 return {ease,stretch:ease<0?(-ease)/garment:0,viable:ease>=0||(-ease)/garment<=fabric.limit};
}

function sleeveAllowance(design={},fabric={},style){
 if(design.fur||design.thick)return {surface:.018,volume:.007};
 if(design.roomySleeve)return {surface:.008,volume:.018};
 if(design.closeSleeve||(design.knit&&fabric.limit&&style!=="tee"))return {surface:.0025,volume:.001};
 return style==="outer"?{surface:.009,volume:.004}:{surface:.0045,volume:.003};
}
function regionalMaterials(text){
 const found={};
 const names={body:"몸판|겉감|shell|body|main fabric",sleeve:"소매(?: 소재)?|sleeves?",collar:"카라|칼라|collar",cuff:"소맷단|커프스|cuffs?",lining:"안감|lining",sole:"밑창|outsole|sole",strap:"끈|스트랩|strap"};
 const textile=/면|울|니트|가죽|퍼|폴리|스판|나일론|레이온|cotton|wool|knit|leather|fur|polyester|spandex|elastane|nylon|rayon|rubber|고무|silk|mesh|satin|velvet/i;
 for(const [region,label] of Object.entries(names)){
   const match=text.match(new RegExp("(?:^|[\\n|;])\\s*(?:"+label+")\\s*[:：]\\s*([^\\n;|]{2,155})","i"));
   if(match&&textile.test(match[1]))found[region]=match[1].trim();
 }
 return found;
}
