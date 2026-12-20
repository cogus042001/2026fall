"use strict";
const itemKinds=[
  ["bag",/핸드백|숄더백|토트백|가방|백팩|크로스백|handbag|backpack|purse|tote|satchel|\bbag\b/i],
  ["shoe",/신발|슈즈|부츠|샌들|구두|운동화|스니커|로퍼|shoe|boot|sandal|sneaker|loafer|footwear/i],
  ["dress",/원피스|드레스|\bdress(?:es)?\b|gown/i],
  ["skirt",/스커트|치마|skirt/i],
  ["outer",/아우터|코트|재킷|자켓|점퍼|패딩|가디건|coat|jacket|parka|cardigan|blazer|zip[- ]?(?:up[- ]?)?hoodie|집업\s*후디/i],
  ["pants",/바지|팬츠|슬랙스|청바지|jeans|pants|trousers|shorts/i],
  ["tee",/티셔츠|반팔|t[- ]?shirt|\btee\b/i],
  ["shirt",/셔츠|상의|니트|블라우스|맨투맨|shirt|blouse|sweater|knit|hoodie|pullover|\btop\b/i]
];
function catalogKind(name){return itemKinds.find(([,pattern])=>pattern.test(name.replace(/_/g," ")))?.[0];}
const catalogKeys={
 skirt:{waist:"waistFlat",hip:"hipFlat",hem:"hemFlat",length:"garmentLength"},
 dress:{chest:"chest",waist:"waistFlat",hem:"hemFlat",sleeve:"sleeve",sleeveWidth:"sleeveFlat",length:"garmentLength"},
 shoe:{length:"shoeLength",width:"itemWidth",heel:"heelHeight",shaft:"shaftHeight"},
 bag:{width:"itemWidth",height:"itemHeight",depth:"itemDepth",strap:"strapLength"}
};
// Dimensions used only to draw a preview. Observed measurements stay separate.
const previewDimensions={
 pants:{length:100,rise:28,hip:49,hem:22,waist:36},outer:{length:80,chest:108,sleeve:60},
 shirt:{length:65,chest:100,sleeve:58,shoulder:42},tee:{length:60,chest:96,sleeve:22,shoulder:40},
 skirt:{length:58,waist:36,hip:48,hem:58},dress:{length:100,chest:94,sleeve:18,waist:40,hem:60},
 shoe:{length:24,width:9,heel:2},bag:{width:25,height:19,depth:9,strap:35}
};
function addCatalogMesh(model,g,fit,scale,cloth,positions,arms){
 const T=THREE,cm=n=>n/scale;
 const mix=(a,b,t)=>a+(b-a)*t;
 const signedPower=(n,p)=>Math.sign(n)*Math.pow(Math.abs(n),p);
 function part(geometry){
   geometry.computeVertexNormals();
   model.add(new T.Mesh(geometry,cloth));
 }
 function surface(rings,point){
   const xyz=[],indices=[],steps=64;
   for(let j=0;j<=rings;j++){
     for(let i=0;i<steps;i++){
       xyz.push(...point(j/rings,i*2*Math.PI/steps));
       if(j){const a=(j-1)*steps+i,b=(j-1)*steps+(i+1)%steps;indices.push(a,b,a+steps,b,b+steps,a+steps);}
     }
   }
   const geom=new T.BufferGeometry();
   geom.setAttribute("position",new T.Float32BufferAttribute(xyz,3));geom.setIndex(indices);part(geom);
 }
 if(g.style==="skirt"){
   const waist=fit.waistY,bottom=Math.max(.035,waist-cm(g.length));
   const hipT=Math.max(.10,Math.min(.94,(waist-fit.hipY)/(waist-bottom)));
   const hip=fit.hipSection,waistR=Math.max(fit.waist/scale,cm(g.waist*2))/(2*Math.PI);
   const hipR=Math.max(fit.hip/scale,cm(g.hip*2))/(2*Math.PI);
   const hemR=cm(g.hem)/Math.PI,fold=g.fabric?.kind==="structured"?.003:.009;
   surface(56,(t,angle)=>{
     const contact=Math.max(0,1-Math.abs(t-hipT)*2.4);
     const radius=t<hipT?mix(waistR,hipR,t/hipT):mix(hipR,hemR,(t-hipT)/(1-hipT));
     const ripple=fold*t*t*Math.cos(g.design?.pleated?16*angle:6*angle);
     const xRadius=Math.max(radius*1.18,contact*Math.max(hip.right,-hip.left)+.004);
     return [(xRadius+ripple)*Math.cos(angle),mix(waist,bottom,t)+ripple*.4,
       (hip.front+hip.back)*.5*contact+(radius*.87+ripple)*Math.sin(angle)];
   });
   return;
 }
 if(g.style==="shoe"){
   for(const sign of [-1,1]){
     const feet=[];
     for(let i=0;i<arms.length;i++)if(positions[i*3]*sign>0&&positions[i*3+1]<.115)feet.push(positions.slice(i*3,i*3+3));
     if(!feet.length)continue;
     const xs=feet.map(v=>v[0]),zs=feet.map(v=>v[2]);
     const cx=(Math.max(...xs)+Math.min(...xs))*.5,cz=(Math.max(...zs)+Math.min(...zs))*.5;
     const width=Math.max(cm(g.width),Math.max(...xs)-Math.min(...xs)+.004);
     const length=Math.max(cm(g.length),Math.max(...zs)-Math.min(...zs)+.004);
     const height=g.design?.boot?Math.max(.15,cm(g.shaft||20)):Math.max(.054,cm(g.heel)*.46+.043);
     surface(36,(t,angle)=>{
       const longitudinal=Math.cos(Math.PI*t),cross=Math.pow(Math.sin(Math.PI*t),.64);
       const widthAtRow=width*.5*cross*(.85+.22*t);
       const sole=.012+cm(g.heel)*Math.pow(1-t,3)*.30;
       const upper=height*(.60+.40*Math.exp(-((t-.31)**2)/.07))*cross;
       return [cx+Math.cos(angle)*widthAtRow,sole+upper*Math.max(0,Math.sin(angle)),cz-length*.5*longitudinal];
     });
     if(g.design?.loafers){
       const upper=new T.MeshStandardMaterial({color:0x302b27,roughness:.46});
       const strap=new T.Mesh(new T.BoxGeometry(width*.78,.008,length*.16,4,1,2),upper);
       strap.position.set(cx,.014+height*.86,cz+length*.13);
       strap.userData.fixedTrim=true;model.add(strap);
     }
   }
   return;
 }
 const hand=[];
 for(let i=0;i<arms.length;i++)if(arms[i]>.65&&positions[i*3]>0&&positions[i*3+1]<.98)hand.push(positions.slice(i*3,i*3+3));
 const grip=hand.length?hand.reduce((a,b)=>a.map((v,k)=>v+b[k]/hand.length),[0,0,0]):[.29,.86,0];
 const w=cm(g.width),h=cm(g.height),d=cm(g.depth);
 const shoulderBag=Boolean(g.design?.shoulderBag);
 if(!shoulderBag){
   const x=grip[0]+w*.12,z=grip[2]+d*.28,drop=cm(g.strap)*.40;
   const y=Math.max(.10,grip[1]-drop-h*.42);
   const corner=g.design?.structuredBag?.31:.55;
   surface(36,(t,angle)=>{
     const cross=Math.pow(Math.sin(Math.PI*t),corner);
     return [x+w*.5*cross*signedPower(Math.cos(angle),corner),
       y+h*.5*signedPower(Math.cos(Math.PI*t),corner),
       z+d*.5*cross*signedPower(Math.sin(angle),corner)];
   });
   const top=y+h*.42;
   const handle=new T.CatmullRomCurve3([
     new T.Vector3(x-w*.36,top,z),new T.Vector3(x-w*.24,top+drop*.76,z),
     new T.Vector3(grip[0],top+drop,z),new T.Vector3(x+w*.25,top+drop*.76,z),
     new T.Vector3(x+w*.36,top,z)
   ]);
   part(new T.TubeGeometry(handle,32,Math.min(.008,w*.028),8,false));
   return;
 }

 const shoulderX=fit.shoulder/scale*.43;
 const shoulder=[],arm=[];
 for(let i=0;i<arms.length;i++){
   const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];
   if(Math.abs(x-shoulderX)<.025&&y>1.28&&y<1.48)shoulder.push([x,y,z]);
   if(x>0&&arms[i]>.55)arm.push([x,y,z]);
 }
 const crest=shoulder.reduce((highest,vertex)=>vertex[1]>highest[1]?vertex:highest,[shoulderX,1.28,0]);
 const drop=Number(g.strap)>0?Math.min(.42,Math.max(.20,cm(g.strap)*.64)):.32;
 const anchorY=crest[1]+.005;
 const top=anchorY-drop;
 const y=Math.max(.11,top-h*.45);
 const atBag=bodySection(positions,model.children[0].geometry.index.array,arms,y)||fit.hipSection;
 // Tuck the bag under the upper arm so that its inner panel sits close
 // to the flank. Its long axis runs along the side of the body.
 const middleArm=arm.filter(v=>Math.abs(v[1]-y)<.075);
 const armRear=middleArm.length?Math.min(...middleArm.map(v=>v[2])):crest[2]-.035;
 const x=atBag.right+d*.40;
 const z=Math.min((atBag.front+atBag.back)*.5,armRear+w*.05);
 const yaw=.22,dx=Math.sin(yaw),dz=Math.cos(yaw);
 const bagPoint=(along,depth,height)=>new T.Vector3(x-along*dx+depth*dz,height,z+along*dz+depth*dx);
 surface(40,(t,angle)=>{
   const cross=Math.pow(Math.sin(Math.PI*t),.21);
   const shape=1+.13*Math.cos(Math.PI*t);
   const a=w*.5*cross*shape*signedPower(Math.cos(angle),.43);
   const depth=d*.5*cross*signedPower(Math.sin(angle),.36);
   return bagPoint(a,depth,y+h*.5*Math.cos(Math.PI*t)).toArray();
 });
 const front=bagPoint(w*.36,0,top), rear=bagPoint(-w*.36,0,top);
 const routingY=top+drop*.54;
 const upperArm=arm.filter(v=>Math.abs(v[1]-routingY)<.055);
 const armFront=upperArm.length?Math.max(...upperArm.map(v=>v[2])):crest[2]+.035;
 const armBack=upperArm.length?Math.min(...upperArm.map(v=>v[2])):crest[2]-.052;
 const runX=mix(crest[0],x,.35);
 const strap=new T.CatmullRomCurve3([
   front,
   new T.Vector3(runX,routingY,Math.max(front.z,armFront+.010)),
   new T.Vector3(crest[0],anchorY-.018,crest[2]+.041),
   new T.Vector3(crest[0]-.002,anchorY,crest[2]),
   new T.Vector3(crest[0]+.004,anchorY-.022,crest[2]-.041),
   new T.Vector3(runX,routingY,Math.min(mix(rear.z,crest[2],.62),armBack-.010)),
   rear
 ]);
 const strapMaterial=cloth.clone();
 strapMaterial.roughness=.72;
 const strapMesh=new T.Mesh(new T.TubeGeometry(strap,60,.0045,8,false),strapMaterial);
 strapMesh.userData.fixedTrim=true;
 model.add(strapMesh);
}
function productMetadata(root,title){
 const products=[];
 function visit(o){
   if(!o||typeof o!=="object")return;
   if(Array.isArray(o)){o.forEach(visit);return;}
   if([].concat(o["@type"]).includes("Product"))products.push(o);
   for(const k of ["@graph","mainEntity","hasVariant"])visit(o[k]);
 }
 for(const el of root.querySelectorAll('script[type="application/ld+json"]'))try{visit(JSON.parse(el.textContent));}catch{}
 return products.find(p=>p.name&&title.toLowerCase().includes(String(p.name).toLowerCase()))||products[0]||{};
}
function extraDimensions(text,kind){
 if(!catalogKeys[kind])return {};
 const fields={width:"가로|너비|width",height:"세로|높이|height",depth:"깊이|depth",strap:"끈 길이|스트랩 길이|strap length",heel:"굽 높이|굽높이|heel height",shaft:"부츠 높이|shaft height",length:"총장|발길이|foot length|length"};
 const result={};
 for(const [key,pattern] of Object.entries(fields)){
   if(!catalogKeys[kind][key])continue;
   const m=text.match(new RegExp("(?:"+pattern+")\\s*(?:\\((cm|mm)\\))?\\s*[:：|]?\\s*(\\d+(?:\\.\\d+)?)\\s*(cm|mm)?","i"));
   if(m){const value=Number(m[2])/((m[1]||m[3]||"").toLowerCase()==="mm"?10:1);if(value>0&&value<180)result[key]=value;}
 }
 return result;
}

// Keep size labels from the merchant separate from physical dimensions.
function catalogSizes(root,meta){
 const sizes=[].concat(meta.size||[]).map(s=>String(s?.name||s));
 for(const group of root.querySelectorAll('ul[option_title]')){
   if(!/size|사이즈/i.test(group.getAttribute("option_title")))continue;
   for(const item of group.querySelectorAll("li[option_value]"))sizes.push((item.getAttribute("title")||item.textContent).trim());
 }
 for(const sel of root.querySelectorAll("select")){
   const label=[sel.name,sel.id,sel.title,sel.getAttribute("option_title"),sel.closest("tr")?.querySelector("th")?.textContent].join(" ");
   if(!/size|사이즈/i.test(label))continue;
   for(const opt of sel.options)sizes.push(opt.textContent.trim());
 }
 return [...new Set(sizes.filter(s=>/^(?:OS|ONE SIZE|FREE|[2-4]?X?[SML]|XX[SL]|\d{2,3}(?:\.5)?(?:\s*mm)?)$/i.test(s)))];
}
