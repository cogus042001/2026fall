async function readProductSwatch(url){
  const img=new Image();
  img.crossOrigin="anonymous";
  img.src=["localhost","127.0.0.1"].includes(location.hostname)?"/api/product-image?url="+encodeURIComponent(url):url;
  await img.decode();
  const canvas=document.createElement("canvas");canvas.width=48;canvas.height=48;
  const ctx=canvas.getContext("2d");ctx.drawImage(img,0,0,48,48);
  const data=ctx.getImageData(4,4,40,40).data;
  const color="#"+[0,1,2].map(c=>{
    const channel=[];for(let i=c;i<data.length;i+=4)channel.push(data[i]);
    return channel.sort((a,b)=>a-b)[Math.floor(channel.length*.42)].toString(16).padStart(2,"0");
  }).join("");
  return {color,image:img};
}
// Rectify each half of a flat product photograph row by row so studio margins
// and the gap between the legs do not become part of the material.
async function readFabricPhoto(url, pants, uploaded=false, verifiedFlat=false,trimSeam=false) {
  const source = new Image();
  source.crossOrigin = "anonymous";
  source.src = url.startsWith("https://") && ["localhost","127.0.0.1"].includes(location.hostname)
    ? "/api/product-image?url="+encodeURIComponent(url) : url;
  await source.decode();
  const canvas=document.createElement("canvas");
  const ratio=Math.min(1,1024/Math.max(source.width,source.height));
  const w=canvas.width=Math.max(1,Math.round(source.width*ratio));
  const h=canvas.height=Math.max(1,Math.round(source.height*ratio));
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  ctx.drawImage(source,0,0,w,h);
  const {data}=ctx.getImageData(0,0,w,h);
  const pixel=(x,y)=>4*(y*w+x);
  const corners=[pixel(0,0),pixel(w-1,0),pixel(0,h-1),pixel(w-1,h-1)];
  const bg=[0,1,2].map(c=>corners.map(i=>data[i+c]).sort((a,b)=>a-b)[2]);
  function foreground(x,y){
    const i=pixel(x,y);
    return data[i+3]>128 && (corners.every(j=>data[j+3]<32) || Math.max(...bg.map((v,c)=>Math.abs(data[i+c]-v)))>32);
  }
  const rows=[];
  for(let y=0;y<h;y++){
    let left=w,right=-1,count=0;
    for(let x=0;x<w;x++)if(foreground(x,y)){left=Math.min(left,x);right=x;count++;}
    if(count>w*.08)rows.push({y,left,right,count});
  }
  if(rows.length<8){
    if(!uploaded)return null;
    const i=pixel(Math.floor(w/2),Math.floor(h/2));
    const color="#"+[0,1,2].map(c=>data[i+c].toString(16).padStart(2,"0")).join("");
    return {image:canvas,color};
  }
  const mid=rows[Math.floor(rows.length*.52)];
  const sample=[];
  for(let y=mid.y;y<Math.min(h,mid.y+12);y++)for(let x=mid.left;x<mid.right;x+=3)
    if(foreground(x,y))sample.push(pixel(x,y));
  const color=sample.length?"#"+[0,1,2].map(c=>sample.map(i=>data[i+c]).sort((a,b)=>a-b)[Math.floor(sample.length/2)].toString(16).padStart(2,"0")).join(""):null;
  const waist=rows[Math.floor(rows.length*.055)];
  const bottom=rows[Math.floor(rows.length*.90)];
  // Head/shoulders, frame-filling closeups and busy backgrounds aren't flat lays.
  let skin=0, sampled=0;
  for(const row of rows.slice(0,Math.ceil(rows.length*.52))){
    for(let x=row.left;x<=row.right;x+=3){
      if(!foreground(x,row.y))continue;
      const i=pixel(x,row.y),r=data[i],g=data[i+1],b=data[i+2];
      sampled++;
      if(r>75 && r-g>14 && g-b>7 && r-b<103)skin++;
    }
  }
  const mayContainModel=sampled>0&&skin/sampled>.048;
  if(mayContainModel&&!uploaded&&!verifiedFlat)return null;
  const flat=waist.right-waist.left>(mid.right-mid.left)*.65 &&
    rows[0].y>h*.012 && rows.at(-1).y<h*.985 && mid.left>w*.015 && mid.right<w*.985 &&
    (!pants || bottom.count>(mid.right-mid.left)*.45);
  if(!flat && !uploaded && !verifiedFlat)return {color};
  if(!flat && !verifiedFlat)return {image:canvas,color};
  const atlas=document.createElement("canvas");atlas.width=512;atlas.height=768;
  const out=atlas.getContext("2d");
  for(let i=0;i<atlas.height;i++){
    const r=rows[Math.min(rows.length-1,Math.floor(i*rows.length/atlas.height))];
    const center=Math.round((r.left+r.right)/2);
    for(let side=0;side<2;side++){
      let a=side?center:r.left,b=side?r.right:center;
      while(a<b&&!foreground(a,r.y))a++;
      while(b>a&&!foreground(b,r.y))b--;
      const margin=trimSeam?Math.max(2,Math.round((b-a)*.045)):1;
      out.drawImage(canvas,a+margin,r.y,Math.max(1,b-a-margin*2),1,side*256,i,256,1);
    }
  }
  const shape=itemOutline(rows,foreground,w);
  let panel;
  if(!pants){
    const core=shape.bands.filter(row=>row.center>.26);
    if(core.length>8 && core.at(-1).y<rows.at(-1).y*.91){
      panel=document.createElement("canvas");panel.width=384;panel.height=512;
      const dst=panel.getContext("2d");
      const center=Math.round((Math.min(...rows.map(r=>r.left))+Math.max(...rows.map(r=>r.right)))/2);
      dst.fillStyle=color||"#282629";dst.fillRect(0,0,panel.width,panel.height);
      let a=center,b=center;
      for(let i=0;i<panel.height;i++){
        const y=Math.round(core[0].y+(core.at(-1).y-core[0].y)*i/(panel.height-1));
        if(foreground(center,y)){
          a=center;b=center;
          while(a>0&&foreground(a-1,y))a--;
          while(b<w-1&&foreground(b+1,y))b++;
        }
        if(b>a+4)dst.drawImage(canvas,a+2,y,b-a-4,1,0,i,panel.width,1);
      }
    }
  }
  let sleeve;
  if(panel){
    // The lower rows of a flat lay contain the sleeve ends on either side
    // of the open space below the body panel.
    const row=rows[Math.floor(rows.length*.84)];
    const runs=[];
    let start=-1;
    for(let x=row.left;x<=row.right+1;x++){
      if(x<=row.right&&foreground(x,row.y)){if(start<0)start=x;}
      else if(start>=0){if(x-start>w*.025)runs.push([start,x]);start=-1;}
    }
    if(runs.length===2 && runs[1][0]-runs[0][1]>w*.10){
      const [left,right]=runs[0],size=Math.max(4,Math.floor((right-left)*.48));
      sleeve=document.createElement("canvas");sleeve.width=sleeve.height=64;
      sleeve.getContext("2d").drawImage(canvas,(left+right-size)/2,row.y-size/2,size,size,0,0,64,64);
    }
  }
  return {image:atlas,panel,sleeve,color,shape};
}
