"use strict";

function parseSizeChart(text) {
  const lines = text.normalize("NFKC").replace(/\r/g, "").split("\n");
  if (/\b(?:inch(?:es)?|inches|mm)\b|인치|밀리미터/i.test(text)) return { entries: {}, ambiguousChest: false };
  const sizeHeading = /(?:^|[ |])((?:XXS|XS|S|M|L|XL|XXL|OS|FREE|ONE SIZE|[0-9]{1,3}))(?=\s*(?:\(cm\)|[ |]|$))/gi;
  for (let index=0; index<lines.length; index++) {
    const labels=[...lines[index].matchAll(sizeHeading)].map(m=>m[1].toUpperCase());
    if (!labels.length || new Set(labels).size!==labels.length) continue;
    const columns=Object.fromEntries(labels.map(label=>[label,{}]));
    const patterns=[
      ["width",/^(?:width|가로)/i],["height",/^(?:height|세로)/i],["depth",/^(?:depth|깊이)/i],["heel",/^(?:heel height|굽높이)/i],["shaft",/^(?:shaft height|부츠 높이)/i],["strap",/^(?:strap length|스트랩 길이)/i],["neck",/^(?:neck width|목\s*너비)/i],["waist",/^(?:waist width|허리\s*(?:단면|너비))/i],["hip",/^(?:hip width|힙\s*(?:단면|너비)|엉덩이\s*(?:단면|너비))/i],
      ["thigh",/^(?:thigh width|허벅지\s*(?:단면|너비))/i],["hem",/^(?:hem width|밑단(?:너비|단면)?)/i],["rise",/^(?:front rise|앞밑위|밑위)/i],
      ["length",/^(?:total length|length|총장)/i],["shoulder",/^(?:shoulder(?: width)?|어깨(?:너비)?)/i],
      ["chest",/^(?:chest width|가슴\s*단면)/i],["sleeveWidth",/^(?:sleeve width|bicep width|소매통|소매 단면)/i],["sleeve",/^(?:sleeve(?: length)?|소매(?:길이)?)/i]
    ];
    for(const line of lines.slice(index+1)){
      const match=patterns.find(([,pattern])=>pattern.test(line.trim()));
      if(!match)continue;
      const values=line.match(/\d+(?:[.,]\d+)?/g)||[];
      if(values.length!==labels.length)continue;
      labels.forEach((label,i)=>columns[label][match[0]]=Number(values[i].replace(",", "."))*(match[0]==="chest"?2:1));
    }
    if(Object.keys(columns[labels[0]]).length>=3)return {entries:columns,ambiguousChest:false};
  }
  const headerPattern = /가슴\s*(?:단면|둘레|너비|너 비|폭)?|어깨\s*(?:너비|넓이|폭)?|소매\s*(?:길이|기장)?|팔\s*길이|총\s*(?:장|기장|길이)|chest\s*(?:width|circumference)?|bust\s*(?:width|circumference)?|shoulder\s*(?:width)?|sleeve\s*(?:length)?|(?:body\s*|total\s*|overall\s*)length|허리\s*(?:단면|둘레)?|밑\s*단|암홀|소매통|waist|hem|armhole/gi;
  function getColumns(line) {
    return [...line.matchAll(headerPattern)].map(([original]) => {
      const label = original.replace(/\s+/g, "").toLowerCase();
      if (/^(가슴|chest|bust)/.test(label)) return { key: "chest", label };
      if (/^(어깨|shoulder)/.test(label)) return { key: "shoulder", label };
      if (/^(소매$|소매길이|소매기장|팔길이|sleeve)/.test(label)) return { key: "sleeve", label };
      if (/^(총|.*length$)/.test(label)) return { key: "length", label };
      return { key: null, label };
    });
  }
  const headerIndex = lines.findIndex((line) => getColumns(line).filter((column) => column.key).length >= 3);
  if (headerIndex === -1) return { entries: {}, ambiguousChest: false };
  const columns = getColumns(lines[headerIndex]);
  const validKeys = columns.map((column) => column.key).filter(Boolean);
  if (new Set(validKeys).size !== validKeys.length) return { entries: {}, ambiguousChest: false };
  const entries = {};
  const seen = new Set();
  let ambiguousChest = false;
  for (const line of lines.slice(headerIndex + 1)) {
    const row = line.trim().match(/^(XXS|XS|S|M|L|XL|XXL|OS|FREE|ONE(?:\s*SIZE)?|프리|[0-9]{1,3})(?=[\s|:])[\s|:]+(.+)$/i);
    if (!row) continue;
    const size = row[1].toUpperCase();
    const numbers = [...row[2].matchAll(/(?:^|[\s|])(\d{1,3}(?:[.,]\d+)?)(?=$|[\s|])/g)]
      .map((match) => Number(match[1].replace(",", ".")));
    if (numbers.length !== columns.length || /\d\s*[-~–]\s*\d/.test(row[2])) continue;
    if (seen.has(size)) {
      delete entries[size];
      continue;
    }
    seen.add(size);
    entries[size] = {};
    columns.forEach(({ key, label }, index) => {
      if (!key) return;
      if (key === "chest" && !/단면|너비|폭|width|둘레|circumference/.test(label)) {
        ambiguousChest = true;
        return;
      }
      const multiplier = key === "chest" && /단면|너비|폭|width/.test(label) ? 2 : 1;
      entries[size][key] = Math.round(numbers[index] * multiplier * 10) / 10;
    });
  }
  return { entries, ambiguousChest };
}

function loadOcrLibrary() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js";
    const timeout = setTimeout(() => { script.remove(); reject(new Error("OCR library timed out")); }, 15000);
    script.onload = () => { clearTimeout(timeout); resolve(window.Tesseract); };
    script.onerror = () => { clearTimeout(timeout); script.remove(); reject(new Error("OCR library failed")); };
    document.head.append(script);
  });
}

function connectChartImport() {
  document.getElementById("local-import").hidden = location.protocol !== "file:";
  const input = document.getElementById("size-capture");
  const button = document.getElementById("scan-chart");
  const status = document.getElementById("scan-status");
  const form = document.getElementById("garment-form");
  const linkInput = document.getElementById("size-link");
  const linkButton = document.getElementById("read-size-link");
  const validImage = (file) => file && ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 12 * 1024 * 1024;
  function disableImport(disabled) {
    for (const control of [button, input, linkButton, linkInput]) control.disabled = disabled;
  }
  function fillChart(text) {
    const inline=inlineMeasurements(text);
    const { entries, ambiguousChest } = Object.keys(inline).length?{entries:inline,ambiguousChest:false}:parseSizeChart(text);
    const hint=catalogKind(form.elements.name.value)||form.elements.style.value;
    if(!Object.keys(entries).length){
      const dims=extraDimensions(text,hint);
      if(Object.keys(dims).length)entries.OS=dims;
    }
    if (!Object.keys(entries).length) return 0;
    const rows=Object.values(entries);
    const outer=rows.some(row=>"chest" in row)&&(/coat|jacket|parka|down jacket|코트|재킷|자켓|점퍼|패딩/i.test(form.elements.name.value)||rows.some(row=>"neck" in row && "hem" in row)||form.elements.style.value==="outer"&&!form.dataset.importedPhoto);
    const pants=rows.some(row=>"rise" in row||("waist" in row && !("chest" in row)));
    const type=catalogKind(form.elements.name.value)||(catalogKeys[hint]?hint:null)||(outer?"outer":pants?"pants":form.elements.style.value==="tee"?"tee":"shirt");
    return fillMeasurements(entries, type, ambiguousChest);
  }
  function fillMeasurements(entries, type, ambiguousChest = false) {
    if(form.elements.style.value!==type){
      form.elements.style.value=type;
      form.elements.style.dispatchEvent(new Event("change"));
    }
    let count = 0;
    const slots = ["XS","S","M","L","XL","XXL"];
    for(const field of form.querySelectorAll('.measure-row input[type="number"]')) field.value="";
    const available = new Set(slots);
    const assignments = Object.entries(entries).slice(0, slots.length).map(([size, measures]) => {
      const matching = slots.find(slot => available.has(slot) && form.elements.namedItem(`${slot}-label`).value.toUpperCase() === size);
      if (matching) available.delete(matching);
      return { size, measures, matching };
    });
    for (const { size, measures, matching } of assignments) {
      const slot = matching ?? available.values().next().value;
      available.delete(slot);
      form.elements.namedItem(`${slot}-label`).value = size;
      for (const [key, value] of Object.entries(measures)) {
        const field = form.elements.namedItem(`${slot}-${key}`);
        if (field && value >= Number(field.min) && value <= Number(field.max)) {
          field.value = String(value);
          count++;
        }
      }
    }
    if (count) {
      for (const slot of available) {
        for (const field of form.querySelectorAll(`input[type="number"][name^="${slot}-"]`)) field.value = "";
      }
      form.querySelector(".garment-measures").open = true;
      fitPeekLanguage.message(status, "ocrFilled", { count }, ambiguousChest ? "ambiguousChest" : undefined);
    }
    return count;
  }
  async function scan(file) {
    fitPeekLanguage.message(status, "loadingOcr");
    disableImport(true);
    if(location.hostname==="127.0.0.1" || location.hostname==="localhost"){
      try {
        const result=await fetch("/api/chart",{method:"POST",body:file,signal:AbortSignal.timeout(65000)});
        if(result.ok && fillChart((await result.json()).text)){disableImport(false);return;}
      } catch {}
    }
    let worker;
    let timer;
    let expired = false;
    const recognize = async () => {
      const tesseract = await loadOcrLibrary();
      if (expired) return null;
      worker = await tesseract.createWorker(["kor", "eng"], 1, {
        logger: ({ status: phase, progress }) => {
          if (!expired && phase === "recognizing text") fitPeekLanguage.message(status, "readingChart", { progress: Math.round(progress * 100) });
        },
      });
      if (expired) { await worker.terminate(); worker = null; return null; }
      return worker.recognize(file);
    };
    try {
      const { data } = await Promise.race([recognize(), new Promise((_, reject) => {
        timer = setTimeout(() => { expired = true; reject(new Error("OCR timed out")); }, 60000);
      })]);
      if (!fillChart(data.text)) {
        fitPeekLanguage.message(status, "chartUnclear");
      }
    } catch {
      fitPeekLanguage.message(status, "chartError");
    } finally {
      clearTimeout(timer);
      if (worker) worker.terminate().catch(() => {});
      disableImport(false);
    }
  }
  form.addEventListener("chart-text",e=>fillChart(e.detail));
  form.addEventListener("chart-file",e=>{if(validImage(e.detail))void scan(e.detail);});
  button.addEventListener("click", () => {
    const file = input.files[0];
    if (validImage(file)) void scan(file);
    else fitPeekLanguage.message(status, "chartFile");
  });
  linkButton.addEventListener("click", async () => {
    let url;
    try { url = new URL(linkInput.value.trim()); } catch {}
    if (url?.protocol !== "https:" || url.username || url.password) {
      fitPeekLanguage.message(status, "invalidLink");
      return;
    }
    delete form.dataset.importedPhoto;
    delete form.dataset.gallery;
    delete form.dataset.sizeOptions;
    delete form.dataset.notes;delete form.dataset.imageRoles;
    form.elements.color.value=form.elements.color.defaultValue;
    const photoStatus = document.getElementById("imported-photo-status");
    fitPeekLanguage.message(photoStatus);
    // Use the prepared data without skipping the review and save step.
    const local=["localhost","127.0.0.1"].includes(location.hostname);
    const host=url.hostname.replace(/^www\./,"");
    if(host==="glowny.co.kr" || host==="plac-official.com"){
      const productId=url.searchParams.get("product_no")||url.pathname.match(/^\/product\/[^/]+\/(\d+)(?:\/|$)/)?.[1];
      const sample=Object.entries(demoItems).find(([,item])=>String(item.id)===productId)?.[0];
      if(host==="plac-official.com" ? sample==="bootcut" : (!local && sample==="denim") || sample==="coat"){
        const item=demoItemDetails(sample);
        form.elements.name.value=item.name;
        form.elements.color.value=item.color;
        form.dataset.importedPhoto=item.photo;
        form.dataset.imageRoles=JSON.stringify(item.imageRoles);
        form.dataset.notes=JSON.stringify(item.notes);
        form.dataset.sizeOptions=JSON.stringify(Object.keys(item.sizes));
        fillMeasurements(item.sizes,item.style);
        fitPeekLanguage.message(photoStatus,"linkedPhoto");
        fitPeekLanguage.message(status);
        return;
      }
    }
    fitPeekLanguage.message(status, "readingLink");
    disableImport(true);
    try {
      let source, base=url.href;
      if(local && !/\.(png|webp|jpe?g)(?:$|\?)/i.test(url.href)){
        const result=await fetch("/api/product?url="+encodeURIComponent(url.href),{signal:AbortSignal.timeout(30000)});
        if(!result.ok)throw Error("Import failed");
        const page=await result.json();source=page.html;base=page.url;
      }else{
        const response=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(15000)});
        if(!response.ok)throw Error("Unavailable");
        if(response.headers.get("content-type")?.startsWith("image/")){await scan(await response.blob());return;}
        source=await response.text();base=response.url;
      }
      const html=document.createElement("template");html.innerHTML=source;
      let title = (html.content.querySelector('meta[property="og:title"]')?.content || html.content.querySelector('h1, title')?.textContent || "").trim();
      const meta=productMetadata(html.content,title);title=meta.name||title;
      form.dataset.sizeOptions=JSON.stringify(catalogSizes(html.content,meta));
      const kind=catalogKind(title)||catalogKind(String(meta.category||""));
      form.elements.style.value=kind||"shirt";
      form.elements.style.dispatchEvent(new Event("change"));
      const detailCopy=itemText(html.content);
      const notes=readProductNotes(html.content,base,title);
      const material=meta.material||html.content.querySelector('[itemprop="material"],.fabric-info,.material-info')?.textContent||
        [...html.content.querySelectorAll(".detail_tab_contents p")].map(p=>p.textContent.trim()).filter(t=>/polyester|cotton|wool|nylon|leather|cashmere|폴리에스터|면\s*\d|울\s*\d/i.test(t)).slice(0,3).join(" · ");
      notes.design=designFrom(title+" "+detailCopy);
      notes.regions=regionalMaterials(detailCopy);
      notes.sizeUp=/한\s*사이즈\s*크게|size up/i.test(detailCopy);
      const modelHeight=detailCopy.match(/MODEL SIZE[^\n]*\n\s*Height\s*[:：]?\s*(1[4-9]\d)/i);
      if(!notes.model&&modelHeight)notes.model={height:+modelHeight[1],size:null};
      const fabricLine=detailCopy.match(/(?:FABRIC|소재)\s*[:：]?\s*\n([^\n]{3,150})/i);
      if(fabricLine)notes.material=fabricLine[1].trim();
      if(typeof material==="string"&&material.trim())notes.material=material.slice(0,220);
      form.dataset.notes=JSON.stringify(notes);
      if(notes.color)form.elements.color.value=notes.color;
      if (title) form.elements.name.value = title.slice(0, 60);
      const schemaPhoto=[].concat(meta.image||[])[0];
      const image = (typeof schemaPhoto==="string"?schemaPhoto:schemaPhoto?.url)||html.content.querySelector('meta[property="og:image"],meta[name="twitter:image"]')?.content ||
        html.content.querySelector('img[itemprop="image"], .keyImg img, .thumbnail img')?.getAttribute("src");
      if (image) {
        const photo = new URL(image, base);
        if (photo.protocol === "https:" && !photo.username && !photo.password) {
          form.dataset.importedPhoto = photo.href;
          const roles={};
          for(const el of html.content.querySelectorAll("img")){
            const src=el.dataset.src||el.getAttribute("src");if(!src)continue;
            let href;try{href=new URL(src,base).href;}catch{continue;}
            const tag=(el.alt||"")+" "+src.split("/").pop();
            for(const [role,re] of [["front",/앞면|정면|front/i],["back",/뒷면|후면|(?:^|[ _-])back(?:[ ._-]|$)/i],["detail",/원단|소재 확대|fabric|swatch/i]])
              if(!roles[role]&&href.startsWith("https:")&&re.test(tag))roles[role]=href;
          }
          form.dataset.imageRoles=JSON.stringify(roles);
          const gallery = [...html.content.querySelectorAll('img.ThumbImage, .product-gallery img, [itemprop="image"]')]
            .map(el => el.getAttribute('data-src') || el.getAttribute('src')).filter(Boolean)
            .map(src => {try{return new URL(src,base).href;}catch{return "";}})
            .filter(src => src.startsWith("https://") && src !== photo.href);
          const detailPhotos=[...html.content.querySelectorAll("#prdDetail img,.detail_tab_free img,img[data-result][src*=NNEditor]")].map(el=>el.dataset.src||el.getAttribute("src")).filter(Boolean).slice(-6).map(src=>new URL(src,base).href);
          form.dataset.gallery = JSON.stringify([...new Set([...gallery,...detailPhotos.slice(-2).concat(detailPhotos.slice(0,-2)),...[].concat(meta.image||[]).map(v=>typeof v==='string'?v:v?.url).filter(v=>v?.startsWith('https:'))])].slice(0,10));
          if(!notes.color){
            try{
              const sample=notes.swatch?await readProductSwatch(notes.swatch):await readFabricPhoto(photo.href,/pants|jeans|trousers|팬츠|데님/i.test(title));
              if(sample?.color)form.elements.color.value=sample.color;
            }catch{}
          }
          fitPeekLanguage.message(photoStatus, "linkedPhoto");
        }
      }
      for (const table of html.content.querySelectorAll("table")) {
        const text = [...table.rows].map((row) =>
          [...row.cells].map((cell) => cell.textContent.trim().replace(/\s+/g, " ")).join(" | ")
        ).join("\n");
        if (fillChart(text)) return;
      }
      // Some storefronts publish their guide as lines of text rather than an HTML table.
      for(const guide of html.content.querySelectorAll('[id*="size" i],[class*="size-guide" i],[class*="sizeguide" i]')){
        const copy=guide.cloneNode(true);
        copy.querySelectorAll("br").forEach(br=>br.replaceWith("\n"));
        copy.querySelectorAll("p,li,div").forEach(block=>block.append("\n"));
        if(fillChart(copy.textContent))return;
      }
      if(Object.keys(inlineMeasurements(detailCopy)).length&&fillChart(detailCopy))return;
      if(fillChart(String(meta.description||"")+" "+(html.content.querySelector(".product-description,[itemprop=description]")?.textContent||"")))return;
      const guideImage=html.content.querySelector('img[alt*="사이즈표"],img[alt*="size chart" i],img[src*="size_chart" i]');
      if(local&&guideImage){
        const src=guideImage.dataset.src||guideImage.getAttribute("src");
        if(src){const res=await fetch("/api/product-image?url="+encodeURIComponent(new URL(src,base).href));
          if(res.ok){await scan(await res.blob());return;}}
      }
      fitPeekLanguage.message(status, "missingChart");
    } catch {
      fitPeekLanguage.message(status, "linkError");
    } finally {
      disableImport(false);
    }
  });
}

if (typeof document !== "undefined") connectChartImport();
