"use strict";

function readProductNotes(root,base,title){
  const text=el=>el?.textContent?.replace(/\s+/g," ").trim()||"";
  const url=new URL(base);
  const notes={url:base,reviews:[]};
  for(const el of root.querySelectorAll('a[href][style*="background"]')){
    let candidate;
    try{candidate=new URL(el.getAttribute("href"),base);}catch{continue;}
    const id=url.searchParams.get("product_no");
    const matches=candidate.origin===url.origin && candidate.pathname===url.pathname &&
      (id?candidate.searchParams.get("product_no")===id:candidate.search===url.search);
    if(!matches)continue;
    const pattern=el.closest("[data-color]")?.dataset.color;
    if(pattern&&!pattern.startsWith("#")){
      try{
        const swatch=new URL(pattern,base);
        if(swatch.protocol==="https:"&&swatch.origin===url.origin){notes.swatch=swatch.href;break;}
      }catch{}
    }
    const hex=el.getAttribute("style").match(/background(?:-color)?\s*:\s*#([\da-f]{6}|[\da-f]{3})\b/i);
    if(matches&&hex){const raw=hex[1];notes.color="#"+(raw.length===3?[...raw].map(c=>c+c).join(""):raw);break;}
  }
  const description=text(root.querySelector('.detail_tab_contents.xans-product-detail,[itemprop="description"],.product-description'))||
    root.querySelector('meta[property="og:description"]')?.content||"";
  notes.lowRise=/로우\s*라이즈|low[- ]rise/i.test(description);
  notes.baggy=/배기|baggy/i.test(title+" "+description);
  notes.sizeDown=/한 치수 작은 사이즈|size down/i.test(description);
  const specs=[...root.querySelectorAll('.size_detail_simple p,[class*="model"] p,[class*="model-info"],[itemprop="description"],p,li')]
    .map(text).filter(s=>s.length<420 && /wearing|wears|모델|착용/.test(s) && !/구매후기|상품후기/.test(s));
  for(const s of specs){
    const height=s.match(/\b(1[4-9]\d(?:\.\d+)?)\s*cm/i);
    const size=s.match(/(?:wears|wearing|착용\s*사이즈|size)\s*[:：]?\s*(XXS|XS|XXL|XL|S|M|L|OS|FREE|\d{1,3})\b/i)||s.match(/\b(XS|XL|S|M|L)\s*(?:사이즈\s*)?착용/);
    if(height&&size){
      notes.model={height:+height[1],size:size[1].toUpperCase(),weight:Number(s.match(/(\d{2}(?:\.\d+)?)\s*kg/i)?.[1])||null};break;
    }
  }
  const add=s=>{if(typeof s==="string" && s.trim() && !notes.reviews.includes(s.trim()))notes.reviews.push(s.trim());};
  for(const el of root.querySelectorAll('[itemprop="reviewBody"],.review-content,.review_content,.review-body,#prdReview .subject')){
    add(text(el));
  }
  function extract(obj){
    if(Array.isArray(obj)){obj.forEach(extract);return;}
    if(!obj||typeof obj!=="object")return;
    if(obj['@graph'])extract(obj['@graph']);
    if(obj['@type']==='Product' && (!obj.name || title.toLowerCase().includes(String(obj.name).toLowerCase())))extract(obj.review);
    if(obj['@type']==='Review')add(obj.reviewBody);
  }
  for(const script of root.querySelectorAll('script[type="application/ld+json"]')){
    try{extract(JSON.parse(script.textContent));}catch{}
  }
  return notes;
}

function appendFittingNotes(results,product,selected,profile,metrics,en,chooseSize){
  const say=(ko,eng)=>en?eng:ko;
  const box=document.createElement("section");box.className="fit-notes";
  function line(label,copy){
    const heading=document.createElement("strong"),p=document.createElement("p");
    heading.textContent=label;p.textContent=copy;box.append(heading,p);
  }
  const parts=[];
  for(const [ko,eng,diff,roomy,fabric,girth] of metrics){
    if(!Number.isFinite(diff))continue;
    if(diff<0 && fabric?.limit && girth){
      const percent=Math.round(-diff/girth*100);
      const possible=-diff/girth<=fabric.limit;
      parts.push(en?eng+" needs about "+percent+"% stretch"+(possible?" and may fit close":" and is likely to feel tight"):
        ko+" 약 "+percent+"% 늘어나야 해요"+(possible?" 몸에 붙는 핏이 예상돼요":" 이 정도로 늘어나는지는 확인이 필요해요"));
      continue;
    }
    parts.push(en?eng+(diff<0?" may feel tight":diff<2?" should fit closely":diff<roomy?" has a little ease":" has room to spare"):
      ko+(diff<0?" 조일 수 있어요":diff<2?" 몸에 가깝게 붙을 수 있어요":diff<roomy?" 약간 여유가 있어요":" 넉넉한 편이에요"));
  }
  if(metrics.some(m=>m[4]?.limit))line(say("원단 신축성","Fabric stretch"),say("혼용률과 짜임으로 신축 가능성을 추정했어요. 실제 늘어나는 비율은 상품의 신축성 실측이 있어야 확인할 수 있어요.","Stretch is estimated from fiber content and construction. Measured elongation is needed to confirm it."));
  if(parts.length)line(say("예상 착용감","Expected fit"),parts.join(en?". ":". ")+".");
  const n=product.notes;
  if(n){
    const regionNames={body:["몸판","Body"],sleeve:["소매","Sleeves"],collar:["카라","Collar"],lining:["안감","Lining"],cuff:["소맷단","Cuffs"],sole:["밑창","Sole"],strap:["끈","Strap"]};
    const composition=Object.entries(n.regions||{}).map(([k,v])=>say(...regionNames[k])+" · "+v);
    if(composition.length)line(say("부위별 소재","Materials by area"),composition.join(" / "));
    if(n.material)line(say("상품 소재","Material"),n.material);
    if(n.sizeUp)line(say("브랜드 사이즈 안내","Brand sizing"),say("브랜드는 정사이즈보다 한 사이즈 크게 선택하길 권해요.","The brand suggests choosing one size up."));
    if(n.lowRise||n.sizeDown)line(say("브랜드 설명","Brand notes"),[
      n.lowRise?say("골반에 걸치는 로우라이즈 디자인이에요.","Designed to sit low on the hips."):"",
      n.sizeDown?say("브랜드는 슬림하게 입으려면 한 사이즈 작게 고르길 권해요.","The brand suggests sizing down for a slimmer fit."):""
    ].filter(Boolean).join(" "));
    if(n.model){
      const m=n.model,delta=profile.height-m.height;
      const ref=product.sizes[m.size],row=product.sizes[selected];
      let copy=m.height+" cm"+(m.weight?" · "+m.weight+" kg":"")+(m.size?" · "+m.size+say(" 착용"," worn"):"");
      copy+=say(" / 내 키 "+profile.height+" cm"," / Your height "+profile.height+" cm");
      if(delta)copy+=say(" (모델보다 "+Math.abs(delta)+" cm "+(delta>0?"큼":"작음")+")"," ("+Math.abs(delta)+" cm "+(delta>0?"taller":"shorter")+")");
      if(m.weight)copy+=say(" · 내 체중 "+profile.weight+" kg"," · Your weight "+profile.weight+" kg");
      if(ref&&row&&selected!==m.size){
        const gap=row.length-ref.length;
        copy+=say(". 선택한 "+selected+"의 총장은 모델 착용 사이즈보다 "+(gap===0?"같아요":Math.abs(gap)+" cm "+(gap>0?"길어요":"짧아요")),". Garment length difference for "+selected+": "+(gap>0?"+":"")+gap+" cm");
      }
      line(say("모델 착용","Model reference"),copy);
      if(ref&&selected!==m.size){
        const button=document.createElement("button");button.type="button";button.className="subtle";
        button.textContent=say("모델이 입은 "+m.size+"를 내 체형에 보기","Try the model’s "+m.size+" on my avatar");
        button.onclick=()=>chooseSize(m.size);box.append(button);
      }
    }
    const fitTerms=/정사이즈|크게|작게|넉넉|타이트|끼는|스판|신축|늘어나|stretch|roomy|true to size|runs (?:small|large)|tight/i;
    const relevant=n.reviews.filter(s=>fitTerms.test(s));
    line(say("구매 후기","Customer reviews"),relevant.length?relevant.slice(0,3).map(s=>{
      const at=s.search(fitTerms),start=Math.max(0,at-40);
      return "“"+(start?"…":"")+s.slice(start,start+115)+(s.length>start+115?"…":"")+"”";
    }).join(" · "):say("상품 페이지에서 핏을 언급한 후기 본문을 확인하지 못했어요.","No fit-related review text was available on the product page."));
    if(n.url){const link=document.createElement("a");link.href=n.url;link.target="_blank";link.rel="noopener noreferrer";link.textContent=say("상품 페이지에서 확인 ↗","View product source ↗");box.append(link);}
  }
  results.append(box);
}
