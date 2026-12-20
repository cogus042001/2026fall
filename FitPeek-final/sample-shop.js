"use strict";

function setupSampleShop(openFitting){
  const shop=document.getElementById("shop");
  const byId=id=>document.getElementById(id);
  const title=byId("shop-title"), size=byId("shop-size"), image=byId("shop-photo");
  const thumbnails=byId("shop-photos"), fitButton=byId("shop-fit");
  const status=byId("shop-status"), cards=byId("shop-products");
  const labels={
    coat:{category:"outer",name:"shopCoat",description:"shopCoatDescription"},
    top:{category:"sampleTop",name:"shopCardigan",description:"shopTopDescription"},
    shoes:{category:"shoe",name:"shopLoafer",description:"shopShoesDescription"},
    bag:{category:"bag",name:"shopBag",description:"shopBagDescription"}
  };
  const itemSizes=new Map();
  const query=new URLSearchParams(location.search);
  let current=Object.hasOwn(labels,query.get("item"))?query.get("item"):"coat";
  let photoRole="front";
  let pending=0;

  function selectPhoto(role,item){
    photoRole=role;
    image.src=item.imageRoles[role];
    image.alt=item.name+" · "+fitPeekLanguage.text(role==="detail"?"shopFabric":role);
    for(const button of thumbnails.querySelectorAll("button")){
      button.setAttribute("aria-pressed",String(button.dataset.role===role));
    }
  }

  function render(item){
    const label=labels[current];
    const category=byId("shop-category");
    category.dataset.i18n=label.category;
    category.textContent=fitPeekLanguage.text(label.category);
    title.textContent=item.name;
    fitPeekLanguage.message(byId("shop-description"),label.description);
    const options=Object.keys(item.sizes);
    size.replaceChildren(...options.map(value=>new Option(value,value)));
    size.value=itemSizes.get(current)??options[0];
    byId("shop-source").href=item.notes.url;
    const material=byId("shop-material");
    material.textContent=item.notes.material||"";
    material.hidden=!item.notes.material;
    thumbnails.replaceChildren(...Object.entries(item.imageRoles).filter(([,url])=>url).map(([role,url])=>{
      const button=document.createElement("button");
      button.type="button";
      button.dataset.role=role;
      button.dataset.i18nAriaLabel=role==="detail"?"shopFabric":role;
      button.setAttribute("aria-label",fitPeekLanguage.text(button.dataset.i18nAriaLabel));
      const photo=new Image();
      photo.src=url;
      photo.alt="";
      button.append(photo);
      return button;
    }));
    thumbnails.hidden=thumbnails.children.length<2;
    selectPhoto("front",item);
    for(const button of cards.querySelectorAll("button")){
      button.setAttribute("aria-pressed",String(button.dataset.item===current));
    }
  }

  for(const [key,label] of Object.entries(labels)){
    const item=demoItemDetails(key);
    const button=document.createElement("button");
    button.type="button";
    button.dataset.item=key;
    const img=new Image();
    img.src=item.photo;
    img.alt="";
    const name=document.createElement("span");
    name.dataset.i18n=label.name;
    name.textContent=fitPeekLanguage.text(label.name);
    button.append(img,name);
    cards.append(button);
  }
  cards.addEventListener("click",event=>{
    const button=event.target.closest("[data-item]");
    if(!button || button.dataset.item===current)return;
    pending++;
    current=button.dataset.item;
    fitButton.disabled=false;
    fitPeekLanguage.message(status);
    const url=new URL(location.href);
    url.searchParams.set("item",current);
    history.replaceState(null,"",url);
    render(demoItemDetails(current));
    title.focus();
  });
  thumbnails.addEventListener("click",event=>{
    const button=event.target.closest("[data-role]");
    if(button)selectPhoto(button.dataset.role,demoItemDetails(current));
  });
  size.addEventListener("change",()=>itemSizes.set(current,size.value));
  document.addEventListener("fitpeek-language-change",()=>selectPhoto(photoRole,demoItemDetails(current)));

  fitButton.addEventListener("click",async()=>{
    const request=++pending;
    const itemKey=current, selected=size.value;
    fitButton.disabled=true;
    fitPeekLanguage.message(status,"sampleLoading");
    try{
      const item=await loadDemoItem(itemKey);
      if(request!==pending || location.hash!=="#shop")return;
      fitPeekLanguage.message(status);
      openFitting(item,selected,value=>{
        size.value=value;
        itemSizes.set(itemKey,value);
      },fitButton);
    }catch{
      if(request===pending)fitPeekLanguage.message(status,"sampleLoadError");
    }finally{
      if(request===pending)fitButton.disabled=false;
    }
  });
  window.addEventListener("hashchange",()=>{
    if(location.hash==="#shop")return;
    pending++;
    fitButton.disabled=false;
    fitPeekLanguage.message(status);
  });
  render(demoItemDetails(current));
}
