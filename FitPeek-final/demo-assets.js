"use strict";
const demoItems={
  denim:{name:"THE BELLA BAGGY JEANS (OCEAN BLUE)",style:"pants",color:"#425068",front:"denim-front",back:"denim-back",id:6133,
    sizes:Object.fromEntries(["XS","S","M","L"].map((size,i)=>[size,{waist:34+2*i,hip:46.5+2*i,hem:25+.5*i,rise:29+i,length:102+2*i}])),
    notes:{baggy:true,lowRise:true,material:"100% Cotton"}},
  bootcut:{name:"기모 부츠컷 데님 팬츠 블루",style:"pants",color:"#354a5e",front:"plac-front",back:"plac-back",id:15383,
    url:"https://plac-official.com/product/detail.html?product_no=15383",
    sizes:{
      S:{length:104,waist:36,hip:48,thigh:28.5,rise:26,hem:25},
      M:{length:105,waist:38,hip:50,thigh:29.5,rise:26.7,hem:25.9},
      L:{length:106,waist:40,hip:52,thigh:30.5,rise:27.4,hem:26.8}
    },notes:{material:"Cotton 90%, Viscose 6%, Polyester 4%",design:{bootcut:true}}},
  top:{name:"Rhea cardigan (Black)",style:"outer",color:"#252423",front:"top-front",back:"top-back",
    url:"https://notyourrose.com/product/rhea-cardigan-black/1701/",
    sizes:{FREE:{length:40,shoulder:33,chest:74,waist:28,sleeve:63,hem:28}},
    notes:{material:"Polyester 62% Rayon 34% Span 4%",design:{offShoulder:true,vHem:true,stretch:true,knit:true}}},
  coat:{name:"G HUSH FUR MID COAT (BLACK)",style:"outer",color:"#221f20",front:"coat-front",back:"coat-back",fabric:"coat-fabric",id:6218,
    sizes:{OS:{neck:21,sleeve:65,chest:106,waist:55,hem:60,length:107}},notes:{material:"Shell & lining: 100% polyester",design:{fur:true,lapelCoat:true}}},
  shoes:{name:"G PENNY STRAP LEATHER LOAFERS (BLACK)",style:"shoe",color:"#211f1e",front:"shoe",id:6205,
    sizes:{230:{},240:{},250:{},260:{}},notes:{material:"Upper: 100% Cowhide / Lining: 100% Pigskin Suede",sizeUp:true,design:{loafers:true}}},
  bag:{name:"G WRINKLE LEATHER SHOULDER BAG (BROWN)",style:"bag",color:"#3e302a",front:"bag",id:6104,
    sizes:{OS:{width:33,height:15,depth:11}},notes:{material:"Shell: 100% Polyurethane / Contrast: 100% Polyester",design:{shoulderBag:true,structuredBag:true}}}
};
function demoItemDetails(key){
  if(!Object.hasOwn(demoItems,key))return null;
  const asset=name=>"demo-assets/"+name+".jpg";
  const item=demoItems[key];
  return {...item,photo:asset(item.front),
    imageRoles:{front:asset(item.front),back:item.back&&asset(item.back),detail:item.fabric&&asset(item.fabric)},
    notes:{reviews:[],url:item.url||"https://glowny.co.kr/product/detail.html?product_no="+item.id,...item.notes}};
}
async function loadDemoItem(key){
  const item=demoItemDetails(key);
  if(!item)return null;
  const {front:frontUrl,back:backUrl,detail}=item.imageRoles;
  const accessories=["shoe","bag"].includes(item.style);
  const surface=async url=>url&&!accessories&&!item.notes.design?.lapelCoat
    ? await readFabricPhoto(url,item.style==="pants",false,true,item.notes.design?.bootcut)
    : null;
  const [front,back,swatch]=await Promise.all([surface(frontUrl),surface(backUrl),detail?(async()=>{const image=new Image();image.src=detail;await image.decode();return image;})():null]);
  return {...item,frontImage:front?.image,backImage:back?.image,frontPanel:front?.panel,backPanel:back?.panel,sleevePhoto:front?.sleeve,swatch};
}
