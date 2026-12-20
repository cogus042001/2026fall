function analyze(body, measurements, style = "shirt", fabric = {limit:0}, offShoulder = false) {
  const target = fabric.limit ? 0 : 8;
  return Object.entries(measurements).map(([name, garment]) => {
    const shoulder = (garment.shoulder ?? body.shoulder) - body.shoulder;
    const fit = circumferenceFit(body.chest,garment.chest,fabric);
    const chest = fit.ease;
    const sleeve = garment.sleeve - body.sleeve + shoulder / 2;
    const score = Math.abs(chest - target) + (offShoulder ? 0 : Math.abs(shoulder - 2))
      + (style === "shirt" ? Math.abs(sleeve) * 0.75 : 0);
    return { name, shoulder, chest, sleeve, score, viable: fit.viable };
  });
}

function activateDemo() {
  const byId = (id) => document.getElementById(id);
  const screens = [...document.querySelectorAll("[data-studio-page]")];
  const links = [...document.querySelectorAll("[data-studio-link]")];
  let product;
  let shopFitting;
  function showScreen(focusHeading = false) {
    const requested = location.hash.slice(1);
    const screen = screens.find(page => page.id === requested && (page.id !== "fitting" || product)) ?? byId("garment");
    screens.forEach(page => { page.hidden = page !== screen; });
    links.forEach(link => {
      if (link.hash === "#" + screen.id) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    if (focusHeading) screen.querySelector("h1").focus();
    window.scrollTo(0, 0);
  }
  showScreen();
  window.addEventListener("hashchange", () => showScreen(true));
  const dialog = byId("fit-dialog");
  const compare = byId("compare-sizes");
  const compareHome = compare.parentNode;
  const denimSwitcher = byId("denim-size-switcher");
  const denimReference = byId("denim-reference");
  const denimMeasurements = byId("denim-measurements");
  const referenceSizes = new Map();
  let appliedSize;
  const profileForm = byId("profile-form");
  const profileContent=byId("profile-content");
  const profileEditor=byId("profile-editor");
  const originalProfileParent=profileContent.parentElement;
  let body;
  let selected = "M";
  const headControl = profileForm.elements.namedItem("head");
  const headMode = profileForm.elements.namedItem("displayHead");
  function syncHeadControl() {
    const hidden = headMode.value !== "yes";
    headControl.closest("label").hidden = hidden;
    headControl.disabled = hidden;
  }
  syncHeadControl();
  headMode.addEventListener("input", syncHeadControl);
  window.addEventListener("pageshow", syncHeadControl);
  const garmentForm = byId("garment-form");
  const angle = byId("angle");
  function paintRange(input) {
    const progress=(input.valueAsNumber-Number(input.min))/(Number(input.max)-Number(input.min));
    input.style.setProperty("--filled",progress*100+"%");
  }
  document.addEventListener("input",event=>{
    if(event.target.matches('input[type="range"]')) paintRange(event.target);
  });
  const viewButtons = [...dialog.querySelectorAll("[data-angle]")];
  const profileViewer = makeAvatarViewer(byId("profile-avatar"));
  let fitViewer;
  const outfitButtons=[...dialog.querySelectorAll("[data-outfit]")];
  function showOutfit(visible){
    outfitButtons.forEach(button=>button.setAttribute("aria-pressed",String((button.dataset.outfit==="dressed")===visible)));
    fitViewer?.showGarment(visible);
  }
  outfitButtons.forEach(button=>button.addEventListener("click",()=>showOutfit(button.dataset.outfit==="dressed")));
  function showAngle(value) {
    angle.value = String(value);
    paintRange(angle);
    byId("angle-value").textContent = `${value}°`;
    viewButtons.forEach((button) => button.setAttribute("aria-pressed", String(Number(button.dataset.angle) === value)));
  }
  viewButtons.forEach((button) => button.addEventListener("click", () => fitViewer?.turn(Number(button.dataset.angle))));
  angle.addEventListener("input", () => fitViewer?.turn(Number(angle.value)));
  const topKeys = { shoulder: "shoulderWidth", chest: "chest", sleeve: "sleeve", sleeveWidth:"sleeveFlat", length: "garmentLength" };
  const entries = ["XS","S","M","L","XL","XXL"];
  const pantsKeys={waist:"waistFlat",hip:"hipFlat",hem:"hemFlat",rise:"rise",length:"garmentLength",thigh:"thighFlat"};
  const outerKeys={neck:"neckWidth",sleeve:"sleeve",sleeveWidth:"sleeveFlat",chest:"chest",waist:"waistFlat",hem:"hemFlat",length:"garmentLength",shoulder:"shoulderWidth"};
  const keysFor=style=>catalogKeys[style]??(style==="outer"?outerKeys:style==="pants"?pantsKeys:topKeys);
  let keys=topKeys;
  function readProfile() {
    const values = new FormData(profileForm);
    const proportions = Object.fromEntries(["arm", "leg", "head", "upper", "lower", "hipWidth", "thigh", "calf", "upperArm", "shoulderWidth", "shoulderSlope", "trapezius"].map(key => [key, Number(values.get(key)) / 100]));
    return { proportions, displayHead: values.get("displayHead") === "yes", height: Number(values.get("height")), weight: Number(values.get("weight")), shape: values.get("shape") };
  }
  const photoInput = byId("reference-photo");
  const reference = byId("body-reference");
  let referenceUrl;
  photoInput.addEventListener("change", () => {
    if (referenceUrl) URL.revokeObjectURL(referenceUrl);
    reference.removeAttribute("src");
    reference.hidden = true;
    const file = photoInput.files[0];
    if (!file) return;
    referenceUrl = URL.createObjectURL(file);
    reference.onload = () => { reference.hidden = false; };
    reference.onerror = () => { fitPeekLanguage.message(byId("profile-status"), "bodyPhotoError"); };
    reference.src = referenceUrl;
  });
  let profile = readProfile();
  try {
    const saved = JSON.parse(sessionStorage.getItem("fitpeek-profile") ||
      localStorage.getItem("fitpeek-saved-profile"));
    if (saved) {
      for (const [name, value] of Object.entries(saved)) {
        const field = profileForm.elements.namedItem(name);
        if (field instanceof HTMLInputElement && ["number", "range"].includes(field.type) ||
            field instanceof HTMLSelectElement) field.value = value;
      }
      syncHeadControl();
      if (profileForm.checkValidity()) {
        profile = readProfile();
        fitPeekLanguage.message(byId("profile-status"), "saved", profile);
      }
    }
  } catch {
    // The fitting screens still share state when browser storage is unavailable.
  }
  let previewTape,fitTape;
  const english=()=>document.documentElement.lang==="en";
  const tapeLabel=k=>(english()?{waist:"Waist",hip:"Hip",thigh:"Thigh"}:{waist:"허리",hip:"엉덩이",thigh:"허벅지"})[k];
  function showTape(){
    if(previewTape)byId("body-tape").textContent=(english()?"Estimated avatar girths · ":"아바타 예상 둘레 · ")+["waist","hip","thigh"].map(k=>tapeLabel(k)+" "+previewTape[k].toFixed(1)+" cm").join(" · ");
  }
  function previewProfile(value) {
    previewTape=profileViewer.update(null,null,value);
    showTape();
  }
  function commitProfile(){
    if(!profileForm.checkValidity())return;
    profile=readProfile();
    previewProfile(profile);
    body=previewTape;
    try{sessionStorage.setItem("fitpeek-profile",JSON.stringify(Object.fromEntries(new FormData(profileForm))));}catch{}
    if((dialog.open || !byId("sample-preview").hidden) && fitViewer && product)update();
  }
  profileForm.addEventListener("input",commitProfile);
  let toastTimer;
  function notifyProfile(edited){
    const toast=byId(edited?"fit-profile-toast":"profile-toast");
    byId(edited?"profile-toast":"fit-profile-toast").textContent="";
    clearTimeout(toastTimer);
    toast.textContent=fitPeekLanguage.text(edited?"profileAppliedToast":"profileSavedToast");
    toastTimer=setTimeout(()=>{toast.textContent="";},2600);
  }
  profileForm.addEventListener("submit",event=>{
    event.preventDefault();
    if(!profileForm.checkValidity())return;
    commitProfile();
    try{localStorage.setItem("fitpeek-saved-profile",JSON.stringify(Object.fromEntries(new FormData(profileForm))));}catch{}
    fitPeekLanguage.message(byId("profile-status"),"saved",profile);
    const edited=profileEditor.open;
    if(edited)profileEditor.close();
    notifyProfile(edited);
  });
  byId("edit-profile").addEventListener("click",()=>{
    byId("profile-editor-content").append(profileContent);
    profileEditor.showModal();
  });
  byId("close-profile-editor").addEventListener("click",()=>profileEditor.close());
  profileEditor.addEventListener("close",()=>{
    originalProfileParent.append(profileContent);
    if(dialog.open || !byId("sample-preview").hidden)byId("edit-profile").focus();
  });
  document.querySelectorAll('input[type="range"]').forEach(paintRange);
  previewProfile(profile);
  body=previewTape;
  profileViewer.turn(18);
  function renderRows(){
    keys=keysFor(garmentForm.elements.style.value);
    byId("garment-fields").innerHTML = entries.map((size) =>
    `<fieldset class="measure-row"><legend>${size}</legend><label><span data-i18n="sizeName"></span><input name="${size}-label" value="${size}" maxlength="18"></label><div class="fields">${Object.entries(keys).map(([key, label]) =>
      `<label><span data-i18n="${label}"></span><input name="${size}-${key}" type="number" min="1" max="${key === "chest" ? 240 : 180}" step="0.1"></label>`
    ).join("")}</div></fieldset>`
  ).join("");
  fitPeekLanguage.render();
  }
  renderRows();
  garmentForm.elements.style.addEventListener("change",renderRows);
  let coatOpen=false;
  const closure=byId("coat-closure");
  function syncClosure(){
    for(const button of closure.querySelectorAll("button"))button.setAttribute("aria-pressed",String((button.dataset.open==="yes")===coatOpen));
  }
  closure.addEventListener("click",event=>{
    const button=event.target.closest("button");
    if(button){coatOpen=button.dataset.open==="yes";syncClosure();update();}
  });
  function showProduct() {
    coatOpen=false;syncClosure();closure.hidden=product.style!=="outer";
    byId("product-name").textContent = product.name;
    byId("product-photo").src = product.photo;
    byId("product-photo").alt = product.name;
    fitPeekLanguage.message(byId("applied"));
    const available = Object.keys(product.sizes);
    appliedSize = available.includes("M") ? "M" : available[0];
    selected = appliedSize;
    compare.replaceChildren(...available.map(name => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.size = name;
      button.textContent = name;
      return button;
    }));
    const header=byId("measurements").closest("table").tHead.rows[0];
    header.replaceChildren(...["size",...Object.values(keysFor(product.style))].map(key=>{
      const cell=document.createElement("th");cell.dataset.i18n=key;cell.textContent=fitPeekLanguage.text(key);return cell;
    }));
    const table = byId("measurements");
    table.replaceChildren();
    for (const [name, measures] of Object.entries(product.sizes)) {
      const row = table.insertRow();
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = name;
      row.append(heading);
      for (const key of Object.keys(keysFor(product.style))) row.insertCell().textContent = measures[key] ?? "—";
    }
  }
  const roles=byId("file-roles");
  let photoBatch=0;
  garmentForm.elements.photo.addEventListener("change",async ()=>{
    const batch=++photoBatch;
    const savePhoto=garmentForm.querySelector("button[type=submit]");savePhoto.disabled=true;
    const files=[...garmentForm.elements.photo.files];
    const fields=garmentForm.elements;
    const initialStyle=fields.style.value;
    if(!fields.name.value && files.length)fields.name.value=files[0].name.replace(/\.[^.]+$/,"").slice(0,60);

    roles.replaceChildren();
    [...garmentForm.elements.photo.files].forEach((file,i)=>{
      const label=document.createElement("label"),select=document.createElement("select");
      label.append(file.name+" ",select);
      for(const key of ["front","back","chartImage","skipFile"]){
        const option=new Option(fitPeekLanguage.text(key),key);option.dataset.i18n=key;select.add(option);
      }
      select.value=/size|chart|사이즈|실측/i.test(file.name)?"chartImage":/back|뒤|후면/i.test(file.name)?"back":(["front","back","chartImage"][i]||"skipFile");
      const scan=()=>{if(select.value==="chartImage")garmentForm.dispatchEvent(new CustomEvent("chart-file",{detail:file}));};
      select.onchange=()=>{select.dataset.manual="yes";scan();};roles.append(label);
    });
    const scans=await Promise.all(files.map(async file=>{
      if(!["localhost","127.0.0.1"].includes(location.hostname)||file.size>12*1024*1024)return {};
      try{const r=await fetch("/api/photo",{method:"POST",body:file,signal:AbortSignal.timeout(60000)});return r.ok?await r.json():{};}catch{return {};}
    }));
    if(batch!==photoBatch)return;
    const selects=[...roles.querySelectorAll("select")];
    const chart=scans.map(r=>r.text&&Object.keys(parseSizeChart(r.text).entries).length>0);
    const i=files.findIndex((f,j)=>!chart[j]&&!/size|chart|사이즈표/i.test(f.name));
    const category=i>=0&&(catalogKind(files[i].name)||catalogKind(scans[i].text||"")||(scans[i].labels||[]).map(catalogKind).find(Boolean));
    if(category && fields.style.value===initialStyle && fields.style.value!==category){
      fields.style.value=category;fields.style.dispatchEvent(new Event("change"));
    }
    const evidence=scans.map(r=>r.text||"");
    const reviewShots=evidence.map(t=>/구매 후기|구매후기|구매자 리뷰|customer reviews|verified purchase/i.test(t));
    if(!garmentForm.dataset.importedPhoto){
      const notes={reviews:[]};
      for(const [index,text] of evidence.entries()){
        if(reviewShots[index])notes.reviews.push(...text.split("\n").filter(line=>/정사이즈|타이트|신축|스판|넉넉|크게|작게|stretch|tight|roomy/i.test(line)));
        const composition=text.split("\n").filter(line=>/cotton|polyester|nylon|wool|폴리에스터|나일론|울|면/i.test(line)&&/\d+\s*%/.test(line));
        notes.regions={...notes.regions,...regionalMaterials(text)};
        if(composition.length)notes.material=composition.slice(0,3).join(" · ");
      }
      garmentForm.dataset.notes=JSON.stringify(notes);
    }
    let frontAssigned=false;
    for(let j=0;j<files.length;j++){
      const select=selects[j],f=files[j];
      if(!select.dataset.manual){
        select.value=reviewShots[j]?"skipFile":chart[j]||/chart|사이즈표/i.test(f.name)?"chartImage":/back|후면|뒷면/i.test(f.name)?"back":frontAssigned?"back":"front";
      }
      if(select.value==="front")frontAssigned=true;
      if(select.value==="chartImage"){
        if(scans[j].text)garmentForm.dispatchEvent(new CustomEvent("chart-text",{detail:scans[j].text}));
        else garmentForm.dispatchEvent(new CustomEvent("chart-file",{detail:f}));
      }
    }
    savePhoto.disabled=false;
  });
  garmentForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = new FormData(garmentForm);
    const files=[...garmentForm.elements.photo.files], selectors=[...roles.querySelectorAll("select")];
    const file=selectors.length?files[selectors.findIndex(el=>el.value==="front")]:files[0];
    const backFile=files[selectors.findIndex(el=>el.value==="back")];
    const name = values.get("name").trim();
    const status = byId("garment-status");
    const importedPhoto = garmentForm.dataset.importedPhoto;
    if (!name || (!file && !importedPhoto) ||
        (file && (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12 * 1024 * 1024))) {
      fitPeekLanguage.message(status, "invalidProduct");
      return;
    }
    const measures = new Map();
    for (const size of entries) {
      const fields = Object.entries(keys).map(([key]) => [key, values.get(`${size}-${key}`)]);
      if (fields.every(([, value]) => value === "")) continue;
      const label = values.get(`${size}-label`).trim();
      if (!label || measures.has(label)) {
        fitPeekLanguage.message(status, "invalidSize");
        return;
      }
      measures.set(label, Object.fromEntries(fields.filter(([,value])=>value!=="").map(([key, value]) => [key, Number(value)])));
    }
    if (!measures.size) {
      const options=JSON.parse(garmentForm.dataset.sizeOptions||"[]");
      for(const label of options.length?options:["—"])measures.set(label,{});
    }
    const photo = file ? URL.createObjectURL(file) : importedPhoto;
    const submit = event.submitter ?? garmentForm.querySelector("button[type=submit]");
    if (submit) submit.disabled = true;
    const image = new Image();
    image.referrerPolicy = "no-referrer";
    image.onerror = () => {
      if (file) URL.revokeObjectURL(photo);
      if (submit) submit.disabled = false;
      fitPeekLanguage.message(status, "productPhotoError");
    };
    image.onload = async () => {
      const pants=values.get("style")==="pants";
      const importedNotes=JSON.parse(garmentForm.dataset.notes||"null");
      const bootcut=pants && (importedNotes?.design?.bootcut || designFrom(name).bootcut);
      const gallery=file?[]:JSON.parse(garmentForm.dataset.gallery||"[]");
      // These gallery assets have confirmed front and rear flat-product views.
      const hints=file?{}:JSON.parse(garmentForm.dataset.imageRoles||"{}");
      const knownFront=hints.front||gallery.find(u=>/\/(b6130684eb27ee3953a423991bcd38f9|1ffcfe19799dc573c5f53b124e1f11e9|bdaad85a4ab2d5b2d291b2cda0241931)\.jpg$/.test(new URL(u).pathname));
      const knownBack=hints.back||gallery.find(u=>/\/(7bde33db4713303a83f48396c940733d|f15cd20daf95f599fe07353ab78e1fb5|abfc765fdcb4a850d6f881bd230376bf)\.jpg$/.test(new URL(u).pathname));
      const fabric=async (u,user=false)=>{try{return await readFabricPhoto(u,pants,user,u===knownFront||u===knownBack,bootcut);}catch{return null;}};
      const backUrl=backFile?URL.createObjectURL(backFile):knownBack;
      let front,back;
      try{
        [front,back]=await Promise.all([knownFront||file?fabric(knownFront||photo,!!file):null,backUrl?fabric(backUrl,!!backFile):null]);
        if((!front?.image||!back) && !file && !knownFront){
          for(const url of gallery.slice(0,5)){
            const candidate=await fabric(url);
            if(candidate?.image && url!==photo){if(!front?.image)front=candidate;else if(!back){back=candidate;break;}}
          }
        }
      }finally{if(backFile)URL.revokeObjectURL(backUrl);}
      if (product?.photo.startsWith("blob:")) URL.revokeObjectURL(product.photo);
      let swatch;
      const pattern=importedNotes?.swatch;
      const detail=hints.detail||gallery.find(u=>u.endsWith("/ec7a4dbe17345bb6ce557f9ecfabdd45.jpg"));
      if(pattern){try{swatch=(await readProductSwatch(pattern)).image;}catch{}}
      if(detail&&!swatch){
        const img=new Image();img.crossOrigin="anonymous";
        img.src=["localhost","127.0.0.1"].includes(location.hostname)?"/api/product-image?url="+encodeURIComponent(detail):detail;
        try{await img.decode();swatch=img;}catch{}
      }
      product = { name, sleevePhoto:front?.sleeve||back?.sleeve, shape:front?.shape, swatch, notes:importedNotes, photo:file?photo:image.src, frontImage:front?.image,backImage:back?.image,frontPanel:front?.panel,backPanel:back?.panel, style: values.get("style"), color: !file && importedPhoto ? values.get("color") : front?.color||back?.color||values.get("color"), sizes: Object.fromEntries(measures) };
      showProduct();
      if (submit) submit.disabled = false;
      fitPeekLanguage.message(status);
      if (location.hash === "#fitting") showScreen(true);
      else location.hash = "fitting";
    };
    image.src = !file && ["localhost","127.0.0.1"].includes(location.hostname) && photo.startsWith("https://")
      ? "/api/product-image?url="+encodeURIComponent(photo) : photo;
  });
  function update(renderAvatar = true) {
    if(!body)return;
    const actual=product.sizes[selected], defaults=itemDimensions(product.style,actual,product.shape);
    // A numeric Korean shoe size is a nominal foot length, not a measured sole length.
    if(product.style==="shoe" && !actual.length && /^\d{3}$/.test(selected))defaults.length=Number(selected)/10;
    const inferredDesign=designFrom(product.name+" "+(product.notes?.material||""));
    const design={...product.notes?.design,...Object.fromEntries(Object.entries(inferredDesign)
      .map(([key,value])=>[key,value||Boolean(product.notes?.design?.[key])]))};
    byId("bootcut-note").hidden=!design.bootcut;
    const regions=product.notes?.regions||{};
    const fabric=fabricBehavior(regions.body||product.notes?.material,design);
    if(catalogKeys[product.style] || Object.keys(previewDimensions[product.style]).some(k=>!(k in actual))){
      compare.querySelectorAll("[data-size]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.size===selected)));
      if(renderAvatar)fitTape=fitViewer.update(body,{design,fabric,regions,sleevePhoto:product.sleevePhoto,shape:product.shape,...defaults,...actual,style:product.style,color:product.color,open:coatOpen,frontPanel:product.frontPanel,backPanel:product.backPanel,frontImage:product.frontImage,backImage:product.backImage,swatch:product.swatch},profile);
      const results=byId("results");results.replaceChildren();
      const summary=document.createElement("p");
      summary.textContent=Object.entries(actual).map(([k,n])=>fitPeekLanguage.text(keysFor(product.style)[k])+" "+n+" cm").join(" · ");
      results.append(summary);
      const notice=document.createElement("p");notice.textContent=english()?"Illustrative shape. Unlisted dimensions use preview proportions.":"형태 미리보기 · 실측이 없는 부분에는 예시 비율을 적용했어요.";results.append(notice);
      appendFittingNotes(results,product,selected,profile,[["허리는","The waist",actual.waist*2-fitTape?.waist,5,fabric,actual.waist*2],["가슴은","The chest",actual.chest-body.chest,8,fabric,actual.chest]],english(),size=>{selected=size;update();});
      return;
    }
    if(product.style==="pants"){
      compare.querySelectorAll("[data-size]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.size===selected)));
      const row=product.sizes[selected];
      if(renderAvatar)fitTape=fitViewer.update(body,{design,fabric,regions,sleevePhoto:product.sleevePhoto,shape:product.shape,...row,lowRise:product.notes?.lowRise,baggy:product.notes?.baggy,style:"pants",color:product.color,frontPanel:product.frontPanel,backPanel:product.backPanel,frontImage:product.frontImage,backImage:product.backImage},profile);
      const results=byId("results");
      results.replaceChildren();
      const caption=document.createElement("p");
      caption.textContent=english()?"Garment circumference − estimated avatar circumference":"옷 둘레 − 아바타 예상 둘레";
      results.append(caption);
      for(const k of ["waist","hip","thigh"]){
        const item=document.createElement("div");item.className="metric";
        const label=document.createElement("span"),amount=document.createElement("strong");
        const value=fitTape?.[k];
        label.textContent=tapeLabel(k)+(value?" · "+value.toFixed(1)+" cm":"");
        const diff=row[k]*2-value;
        amount.textContent=Number.isFinite(diff)?(diff>=0?"+":"")+diff.toFixed(1)+" cm":(english()?"Unavailable":"비교 자료 없음");
        item.append(label,amount);results.append(item);
      }
      if(denimSwitcher.hidden){
        const lengthLabel=document.createElement("span"),lengthValue=document.createElement("strong");
        const lengthMetric=document.createElement("div");lengthMetric.className="metric";
        lengthLabel.textContent=fitPeekLanguage.text("garmentLength");
        const reference=product.sizes.M?.length;
        const lengthDiff=row.length-reference;
        const comparison=reference&&selected!=="M"&&lengthDiff?
          " ("+(lengthDiff>0?"+":"")+lengthDiff.toFixed(1)+" cm "+(english()?"vs M":"· M 대비")+")":"";
        lengthValue.textContent=row.length+" cm"+comparison;
        lengthMetric.append(lengthLabel,lengthValue);results.append(lengthMetric);
      }else{
        showDenimMeasurements();
      }
      appendFittingNotes(results,product,selected,profile,[
        [product.notes?.lowRise?"허리밴드는":"허리는","The waistband",row.waist*2-fitTape?.waist,5,fabric,row.waist*2],
        ["엉덩이는","The seat",row.hip*2-fitTape?.hip,6,fabric,row.hip*2],["허벅지는","The thigh",row.thigh*2-fitTape?.thigh,5,fabric,row.thigh*2]
      ],english(),size=>{selected=size;update();});
      const drape=fitTape?.trouserDrape;
      if(drape){
        const details=document.createElement("p");
        const length=drape.excessLength>1
          ? (english()?"Extra length rests over the instep.":"남는 기장이 발등에 닿아 밑단에 주름이 생겨요.")
          : drape.hemAboveFloor>7
            ? (english()?"The hem clears the foot.":"밑단이 발등 위로 떨어져요.")
            : (english()?"The hem falls near the instep.":"밑단이 발등 가까이에 떨어져요.");
        const fitMessage=drape.openWidth
          ? fitPeekLanguage.text("waistOpenPreview")
          : drape.hipShortfall>2 ? fitPeekLanguage.text("tightHips") : "";
        details.textContent=[fitMessage,length].filter(Boolean).join(" ");
        results.prepend(details);
      }
      return;
    }
    const all = analyze(body, product.sizes, product.style,fabric,design.offShoulder);
    const recommended = all.filter((row) => row.viable).sort((a, b) => a.score - b.score)[0];
    const current = all.find((row) => row.name === selected);
    compare.querySelectorAll("[data-size]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.size === selected)));
    const number = new Intl.NumberFormat(document.documentElement.lang, { maximumFractionDigits: 1, signDisplay: "exceptZero" });
    const metrics = [["chestEase", current.chest, true], ["shoulderDifference", current.shoulder, true],
      product.style === "tee" ? ["garmentSleeve", product.sizes[selected].sleeve, false] : ["wristDifference", current.sleeve, true]];
    if(product.style==="outer" && !product.sizes[selected].shoulder){metrics.splice(1,2,["garmentSleeve",product.sizes[selected].sleeve,false]);}
    if(design.offShoulder)metrics.splice(1,2,["garmentSleeve",actual.sleeve,false]);
    const headline = document.createElement("p");
    headline.className = "recommend";
    headline.textContent = recommended
      ? fitPeekLanguage.text("recommended", { size: recommended.name })
      : fitPeekLanguage.text("noFit");
    const results = byId("results");
    results.replaceChildren(headline);
    for (const [key, value, signed] of metrics) {
      const metric = document.createElement("div");
      metric.className = "metric";
      const label = document.createElement("span");
      label.textContent = fitPeekLanguage.text(key);
      const amount = document.createElement("strong");
      amount.textContent = `${signed ? number.format(value) : value} cm`;
      metric.append(label, amount);
      results.append(metric);
    }
    appendFittingNotes(results,product,selected,profile,[["가슴은","The chest",current.chest,10,fabric,actual.chest]],english(),size=>{selected=size;update();});
    if(product.style==="outer" && coatOpen){
      const hint=document.createElement("p");
      hint.textContent=english()?"Ease values refer to the fastened coat. The open preview shows how the front panels hang.":"여유량은 앞을 잠갔을 때 기준이에요. 열린 상태에서는 양쪽 앞판이 떨어지는 모습을 확인해 보세요.";
      results.prepend(hint);
    }
    if (renderAvatar) fitViewer.update(body, { design,fabric,regions,sleevePhoto:product.sleevePhoto,shape:product.shape,...defaults, open:coatOpen, swatch:product.swatch, color: product.color, style: product.style, frontPanel:product.frontPanel,backPanel:product.backPanel,frontImage: product.frontImage, backImage: product.backImage }, profile);
  }
  document.addEventListener("fitpeek-language-change", () => {
    showTape();
    if (fitViewer && product) update(false);
  });
  function startFit() {
    showOutfit(true);
    if (!fitViewer) {
      fitViewer = makeAvatarViewer(byId("avatar"), showAngle);
      showAngle(0);
    }
    update();
  }
  byId("open-fit").addEventListener("click", () => {
    selected = appliedSize;
    dialog.showModal();
    startFit();
  });

  const samplePreview=byId("sample-preview");
  const sampleCategories=byId("sample-categories");
  const denimSamples=byId("denim-samples");
  const sampleStatus=byId("sample-status");
  const fitGrid=byId("fit-grid");
  const sampleCache=new Map();
  const sampleSizes=new Map();
  let pendingSample=0;
  let previousProduct;
  let comparisonKey;
  let denimKey="denim";
  sampleStatus.removeAttribute("data-i18n");
  fitPeekLanguage.message(sampleStatus,"chooseCategory");

  function showDenimMeasurements(){
    let referenceSize=referenceSizes.get(comparisonKey);
    if(referenceSize===selected){
      referenceSize=Object.keys(product.sizes).find(size=>size!==selected);
      referenceSizes.set(comparisonKey,referenceSize);
    }
    for(const option of denimReference.options)option.disabled=option.value===selected;
    denimReference.value=referenceSize;
    byId("denim-reference-heading").textContent=fitPeekLanguage.text("referenceSizeHeading",{size:referenceSize});
    byId("denim-selected-heading").textContent=fitPeekLanguage.text("tryOnSizeHeading",{size:selected});
    const baseline=product.sizes[referenceSize], current=product.sizes[selected];
    const format=new Intl.NumberFormat(document.documentElement.lang,{maximumFractionDigits:1});
    const signed=new Intl.NumberFormat(document.documentElement.lang,{maximumFractionDigits:1,signDisplay:"exceptZero"});
    const metrics=["waist","hip","thigh","length","hem"].filter(key=>Number.isFinite(baseline[key])&&Number.isFinite(current[key]));
    byId("denim-measurement-rows").replaceChildren(...metrics.map(key=>{
      const row=document.createElement("tr");
      const heading=document.createElement("th");
      heading.scope="row";
      heading.textContent=fitPeekLanguage.text(key==="thigh"?"denimThighWidth":pantsKeys[key]);
      row.append(heading);
      row.insertCell().textContent=format.format(baseline[key]);
      row.insertCell().textContent=format.format(current[key]);
      row.insertCell().textContent=signed.format(current[key]-baseline[key]);
      return row;
    }));
  }

  function showDenimSwitcher(visible){
    denimSwitcher.hidden=denimMeasurements.hidden=!visible;
    if(visible){
      const sizes=Object.keys(product.sizes);
      const preferred=referenceSizes.get(comparisonKey);
      referenceSizes.set(comparisonKey, sizes.includes(preferred)&&preferred!==selected
        ? preferred : sizes.find(size=>size!==selected));
      denimReference.replaceChildren(...sizes.map(size=>new Option(size,size)));
      byId("denim-size-label").after(compare);
      compare.setAttribute("aria-labelledby","denim-size-label");
    }else{
      compareHome.insertBefore(compare,byId("bootcut-note"));
      compare.removeAttribute("aria-labelledby");
    }
  }
  denimReference.addEventListener("change",()=>{
    referenceSizes.set(comparisonKey,denimReference.value);
    showDenimMeasurements();
  });

  async function selectSample(key) {
    const request=++pendingSample;
    fitPeekLanguage.message(sampleStatus,"sampleLoading");
    try {
      if(!sampleCache.has(key))sampleCache.set(key,await loadDemoItem(key));
      if(request!==pendingSample || location.hash!=="#compare")return;
      if(!comparisonKey)previousProduct={product,selected,appliedSize,coatOpen};
      if(comparisonKey)sampleSizes.set(comparisonKey,selected);
      product=sampleCache.get(key);
      showProduct();
      selected=sampleSizes.get(key)??appliedSize;
      comparisonKey=key;
      const isDenim=key==="denim" || key==="bootcut";
      if(isDenim)denimKey=key;
      showDenimSwitcher(isDenim && Object.keys(product.sizes).length>1);
      denimSamples.hidden=!isDenim;
      for(const button of sampleCategories.querySelectorAll("button")){
        button.setAttribute("aria-pressed",String(button.dataset.sample===(isDenim?"denim":key)));
      }
      for(const button of denimSamples.querySelectorAll("button")){
        button.setAttribute("aria-pressed",String(button.dataset.sample===key));
      }
      byId("sample-name").textContent=product.name;
      byId("sample-source").href=product.notes.url;
      fitPeekLanguage.message(sampleStatus);
      samplePreview.hidden=false;
      byId("sample-grid").append(fitGrid);
      startFit();
    }catch{
      if(request===pendingSample)fitPeekLanguage.message(sampleStatus,"sampleLoadError");
    }
  }
  sampleCategories.addEventListener("click",event=>{
    const button=event.target.closest("[data-sample]");
    if(button)void selectSample(button.dataset.sample==="denim"?denimKey:button.dataset.sample);
  });
  denimSamples.addEventListener("click",event=>{
    const button=event.target.closest("[data-sample]");
    if(button)void selectSample(button.dataset.sample);
  });
  window.addEventListener("hashchange",()=>{
    if(location.hash==="#compare")return;
    pendingSample++;
    fitPeekLanguage.message(sampleStatus,"chooseCategory");
    if(!comparisonKey)return;
    showDenimSwitcher(false);
    comparisonKey=null;
    samplePreview.hidden=true;
    denimSamples.hidden=true;
    for(const button of sampleCategories.querySelectorAll("button"))button.setAttribute("aria-pressed","false");
    dialog.append(fitGrid);
    product=previousProduct.product;
    if(product){
      showProduct();
      ({selected,appliedSize,coatOpen}=previousProduct);
      syncClosure();
    }else if(location.hash==="#fitting"){
      showScreen();
    }
  });

  byId("close-fit").addEventListener("click", () => dialog.close());
  compare.addEventListener("click", event => {
    const button = event.target.closest("[data-size]");
    if (!button) return;
    if(!denimSwitcher.hidden && button.dataset.size===referenceSizes.get(comparisonKey)){
      referenceSizes.set(comparisonKey,selected);
    }
    selected = button.dataset.size;
    showOutfit(true);
    if(comparisonKey)sampleSizes.set(comparisonKey,selected);
    update();
  });
  const demoKey=new URLSearchParams(location.search).get("sample");
  if(location.hash==="#compare" && ["denim","bootcut"].includes(demoKey))void selectSample(demoKey);
  else if(demoKey)loadDemoItem(demoKey).then(item=>{
    if(!item || ["#compare","#shop"].includes(location.hash))return;
    product=item;showProduct();location.hash="fitting";showScreen();
    if(new URLSearchParams(location.search).get("view")==="fit")byId("open-fit").click();
  }).catch(()=>fitPeekLanguage.message(byId("garment-status"),"productPhotoError"));
  const applyLabel=byId("apply-size").firstElementChild;
  const shopReturn=byId("back-to-shop");
  const shopItem=byId("shop-fit-item");
  shopReturn.addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{
    if(!shopFitting)return;
    const {prior,trigger}=shopFitting;
    shopFitting=null;
    shopReturn.hidden=true;
    shopItem.hidden=true;
    fitPeekLanguage.message(applyLabel,"apply");
    product=prior.product;
    if(product){
      showProduct();
      ({selected,appliedSize,coatOpen}=prior);
      syncClosure();
    }
    if(location.hash==="#shop")trigger.focus();
  });
  window.addEventListener("hashchange",()=>{
    if(shopFitting && location.hash!=="#shop")dialog.close();
  });
  byId("apply-size").addEventListener("click", () => {
    if(shopFitting){
      shopFitting.apply(selected);
    }else{
      appliedSize=selected;
      fitPeekLanguage.message(byId("applied"),"applied",{size:selected});
    }
    dialog.close();
  });

  setupSampleShop((item,size,apply,trigger)=>{
    const prior={product,selected,appliedSize,coatOpen};
    shopFitting={prior,apply,trigger};
    product=item;
    showProduct();
    selected=size;
    shopItem.textContent=item.name;
    shopItem.hidden=false;
    shopReturn.hidden=false;
    fitPeekLanguage.message(applyLabel,"shopApply");
    dialog.showModal();
    startFit();
    fitViewer?.turn(0);
  });
}

if (typeof document !== "undefined") activateDemo();
