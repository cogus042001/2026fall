"use strict";

// Cache the neutral anatomical surface. All profiles start from the same rest pose.
const mannequinBase = (() => {
  const decode = data => new DataView(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer);
  const xyz = decode(fitPeekHumanMesh.positions);
  const faces = decode(fitPeekHumanMesh.indices);
  const points = Array.from({length: xyz.byteLength / 6}, (_, i) =>
      [0, 2, 4].map(offset => xyz.getInt16(i * 6 + offset, true) / 1000));
  const indices = Array.from({length: faces.byteLength / 2}, (_, i) => faces.getUint16(2*i, true));
  // Polish fine surface details like a cast display form, retaining the large anatomical landmarks.
  const adjacent = points.map(() => new Set());
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=indices.slice(i,i+3);
    adjacent[a].add(b).add(c); adjacent[b].add(a).add(c); adjacent[c].add(a).add(b);
  }
  let polished=points;
  for(let pass=0;pass<8;pass++){
    polished=polished.map((v,i)=>{
      const neighbors=adjacent[i];
      if(!neighbors.size)return v;
      const blend=v[1]>1.8 && v[1]<3.6 && Math.abs(v[0])<1.48 ? .65 : .26;
      const sum=[0,0,0];
      for(const j of neighbors) for(let axis=0;axis<3;axis++)sum[axis]+=polished[j][axis];
      return v.map((n,axis)=>n*(1-blend)+sum[axis]*blend/neighbors.size);
    });
  }
  return {points:polished,indices};
})();

// Shade the pile on the curved shell, independent of the boundaries of the
// reference photographs. The two noise scales model vertical nap and fine fibres.
function coatPileMaterial(meshes,swatch){
  const T=THREE, size=256;
  const mapCanvas=document.createElement("canvas");
  mapCanvas.width=mapCanvas.height=size;
  const ctx=mapCanvas.getContext("2d");
  let reference;
  if(swatch){
    ctx.drawImage(swatch,swatch.width*.32,swatch.height*.30,swatch.width*.18,swatch.height*.21,0,0,size,size);
    reference=ctx.getImageData(0,0,size,size).data;
  }
  const mapPixels=ctx.createImageData(size,size);
  const bumpCanvas=document.createElement("canvas");
  bumpCanvas.width=bumpCanvas.height=size;
  const bumpCtx=bumpCanvas.getContext("2d");
  const bumpPixels=bumpCtx.createImageData(size,size);
  const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const theta=2*Math.PI/size;
  function noise(x,y,columns,rows){
    const sx=(x+size)%size/size*columns,sy=y/size*rows;
    const a=Math.floor(sx),b=Math.floor(sy);
    const u=sx-a,v=sy-b;
    const top=mix(hash(a,b),hash((a+1)%columns,b),u);
    const bottom=mix(hash(a,(b+1)%rows),hash((a+1)%columns,(b+1)%rows),u);
    return mix(top,bottom,v)-.5;
  }
  for(let y=0;y<size;y++){
    for(let x=0;x<size;x++){
      const alongPile=x+5*Math.sin(y*theta)+2*Math.sin(y*theta*3);
      const nap=noise(alongPile,y,104,9);
      const tuft=noise(alongPile,y,19,7);
      const fine=hash(x,y)-.5;
      const i=(y*size+x)*4;
      const observed=reference?Math.max(-9,Math.min(10,reference[i]-29))*.45:0;
      const tone=40+observed+28*tuft+15*nap+11*fine;
      const bump=126+25*tuft+39*nap+38*fine;
      mapPixels.data.set([tone*.97,tone*.96,tone,255],i);
      bumpPixels.data.set([bump,bump,bump,255],i);
    }
  }
  ctx.putImageData(mapPixels,0,0);
  bumpCtx.putImageData(bumpPixels,0,0);
  const map=new T.CanvasTexture(mapCanvas), bumpMap=new T.CanvasTexture(bumpCanvas);
  for(const texture of [map,bumpMap]){
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.anisotropy=6;
  }
  map.colorSpace=T.SRGBColorSpace;
  const pile=new T.MeshPhysicalMaterial({color:0xffffff,map,bumpMap,bumpScale:.0016,roughness:.82,
    sheen:.54,sheenRoughness:.79,sheenColor:0x484955,side:T.DoubleSide});
  for(const mesh of meshes){
    const geometry=mesh.geometry;
    if(!geometry.hasAttribute("uv")){
      const vertices=geometry.attributes.position, uv=[];
      for(let i=0;i<vertices.count;i++)uv.push((vertices.getX(i)+vertices.getZ(i)*.45)*9,vertices.getY(i)*2.8);
      geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    }
    mesh.material=pile;
  }
}

function buildAvatarModel(body, garment, profile) {
  const T = THREE, model = new T.Group();
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const smooth = (a,b,n) => {const t=clamp((n-a)/(b-a),0,1);return t*t*(3-2*t);};
  const bell = (n,center,width) => Math.exp(-((n-center)**2)/(width*width));
  const p = profile.proportions || {};
  const stature = profile.height/166;
  const mass = clamp(Math.sqrt(profile.weight/(57*stature*stature)),.78,1.43);
  const upper = mass*(1+.17*(p.upper||0));
  const lower = mass*(1+.17*(p.lower||0));
  const shoulder = (profile.shape==="natural"?1.05:1)*(1+.14*(p.shoulderWidth||0));
  const hip = lower*(profile.shape==="wave"?1.055:1);
  const armLength = (1+.10*(p.arm||0));
  const neckPlane=4.68;
  const headScale=1+.10*(p.head||0);
  const porcelain = new T.MeshStandardMaterial({color:"#dce0e3",roughness:.76,side:T.DoubleSide});
  const roughness=garment?.design?.glossy?.42:garment?.design?.fur?.98:.86;
  const cloth = garment && new T.MeshStandardMaterial({color:garment.color,roughness,side:T.DoubleSide});
  const positions=[], arms=[], restHeight=[];
  const design=garment?.design||{};
  const offShoulder=design.offShoulder;
  const lapelCoat=garment?.style==="outer"&&design.lapelCoat;
  const unifiedHoodie=design.hood&&garment?.swatch&&design.ribHem;
  const hemY = garment ? Math.max(["dress","outer"].includes(garment.style)?.09:.48, 1.405 - garment.length / (100 * stature)) : 0;

  for(const [rx,ry,rz] of mannequinBase.points){
    const ax=Math.abs(rx),side=Math.sign(rx);
    // The gap between arm and flank slopes outward from the axilla toward the hand.
    const boundary=1.49+Math.max(0,2.85-ry)*.57;
    const arm=smooth(boundary-.08,boundary+.26,ax)*smooth(-1.1,-.48,ry)*(1-smooth(3.8,4.32,ry));
    const belowNeck=1-smooth(3.93,4.79,ry);
    const legWeight=1-smooth(-.9,1.32,ry);
    const volume=1+belowNeck*((upper-1)*(1-legWeight)+(hip-1)*legWeight);
    const width=volume*(1+(shoulder-1)*bell(ry,3.75,.65));
    let x=rx*width*(1-(profile.shape==="wave"?.06:.025)*bell(ry,.85,.75));
    const pelvisBand=smooth(-2.10,-.92,ry)*(1-smooth(-.38,.92,ry));
    x*=1+.16*(p.hipWidth||0)*pelvisBand*(1-arm);
    // Blend the front bust into a gently rounded display-form surface.
    const chestFront = smooth(1.48,2.12,ry)*(1-smooth(3.30,3.96,ry))
      * (1-smooth(1.12,1.62,ax))*smooth(.52,1.03,rz);
    // Broad paired arcs catch a soft highlight without a ridge across the sternum.
    const softContour = 1.26 + .19*bell(ry,2.66,.86)*bell(ax,.70,.58) - .18*rx*rx;
    let z=(rz + .84*chestFront*(softContour-rz) - .38)*volume;
    // Scale around the limb axis so local thickness does not move the whole limb.
    const thighBand=smooth(-4.2,-3.2,ry)*(1-smooth(-2.1,-1.05,ry));
    const calfBand=smooth(-7.55,-6.25,ry)*(1-smooth(-5.35,-4.25,ry));
    const legGain=.24*((p.thigh||0)*thighBand+(p.calf||0)*calfBand);
    const legAxis=side*(1.03+.40*(1-smooth(-6.2,-1.3,ry)))*volume;
    x+=(x-legAxis)*legGain;
    z+=(z+.18*volume)*legGain;
    let y=ry;
    const pivot=1.51, turn=-.51, dx=(ax-pivot)*armLength,dy=(ry-3.74)*armLength;
    const posedX=side*(pivot*shoulder+Math.max(0,hip-1)*.84+dx*Math.cos(turn)-dy*Math.sin(turn));
    x+=(posedX-x)*arm;
    y+=(3.74+dx*Math.sin(turn)+dy*Math.cos(turn)-y)*arm;
    const armBand=arm*smooth(1.45,2.12,ry)*(1-smooth(3.22,3.83,ry));
    const armGain=(.34*(p.upperArm||0)+.55*(upper-1))*armBand;
    const restAxis=1.78+.66*(3.74-ry);
    const posedAxis=side*(pivot*shoulder+Math.max(0,hip-1)*.84+
      (restAxis-pivot)*armLength*Math.cos(turn)-dy*Math.sin(turn));
    x+=(x-posedAxis)*armGain;
    z+=(z-.12*volume)*armGain;
    // Rotate the forearm back toward the side seam, with a gradual elbow transition.
    const forearm=arm*(1-smooth(1.38,2.60,ry));
    const elbowY=1.38, elbowZ=.17, pitch=.33;
    const localY=y-elbowY, localZ=z-elbowZ;
    y+=forearm*(localY*(Math.cos(pitch)-1)-localZ*Math.sin(pitch));
    z+=forearm*(localY*Math.sin(pitch)+localZ*(Math.cos(pitch)-1));
    // Bring the feet underneath the hips while retaining the knee and calf contours.
    x-=side*.77*(1-smooth(-7.7,-.95,ry));
    // A small forward step opens the stance while leaving the pelvis level.
    const stride=(1-smooth(-7.4,-1.25,ry))*(1-arm);
    z+=stride*(side>0?.47:-.17);
    x+=side*stride*.12;
    y+=(.28+(p.leg||0)*.69)*smooth(-8.16,-1.2,ry)*(1-smooth(-1.2,4.0,ry))*(1-arm);
    const slope=(p.shoulderSlope||0)*.31*smooth(.60,2.18,ax)*bell(ry,3.68,1.30);
    const trap=(p.trapezius||0)*.33*bell(ax,.89,.49)*bell(ry,4.32,.62);
    y+=slope+trap;
    if(ry>neckPlane){
      x*=headScale;z*=headScale;y=neckPlane+(y-neckPlane)*headScale;
    }
    const world=[x*.111,(y+8.163)*.111,z*.111];
    positions.push(...world);
    arms.push(arm);
    restHeight.push(ry);

  }
  const makeMesh=(coords,indices,material)=>{
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(coords,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    model.add(new T.Mesh(geometry,material));
    return geometry;
  };
  const indices=[], rim=new Map();
  // Clip crossed faces at the neck plane, sharing edge vertices to preserve smooth normals.
  const intersection=(a,b)=>{
    const key=Math.min(a,b)+":"+Math.max(a,b);
    if(rim.has(key))return rim.get(key);
    const t=(neckPlane-restHeight[a])/(restHeight[b]-restHeight[a]);
    const index=positions.length/3;
    for(let j=0;j<3;j++)positions.push(positions[a*3+j]+t*(positions[b*3+j]-positions[a*3+j]));
    rim.set(key,index);return index;
  };
  for(let i=0;i<mannequinBase.indices.length;i+=3){
    const tri=mannequinBase.indices.slice(i,i+3);
    if(profile.displayHead || tri.every(v=>restHeight[v]<=neckPlane))indices.push(...tri);
    else if(tri.some(v=>restHeight[v]<=neckPlane)){
      const poly=[];
      tri.forEach((a,k)=>{
        const b=tri[(k+1)%3], inside=restHeight[a]<=neckPlane;
        if(inside)poly.push(a);
        if(inside!==(restHeight[b]<=neckPlane))poly.push(intersection(a,b));
      });
      for(let k=1;k<poly.length-1;k++)indices.push(poly[0],poly[k],poly[k+1]);
    }

  }
  const bodyGeometry = makeMesh(positions,indices,porcelain);
  const uncoveredBody = bodyGeometry.index;
  if(rim.size){
    const pts=[...rim.values()].map(i=>positions.slice(i*3,i*3+3));
    const cz=pts.reduce((s,v)=>s+v[2],0)/pts.length;
    pts.sort((a,b)=>Math.atan2(a[2]-cz,a[0])-Math.atan2(b[2]-cz,b[0]));
    const cy=pts[0][1]+.038;
    const top=pts.map(([x,y,z])=>[x*.90,cy,cz+(z-cz)*.90]);
    const collarFaces=[];
    for(let i=0;i<pts.length;i++){
      const j=(i+1)%pts.length, n=pts.length;
      collarFaces.push(i,i+n,j,j,i+n,j+n);
    }
    makeMesh([...pts.flat(),...top.flat()],collarFaces,porcelain);
    const cap=top.flat(),capFaces=[];
    for(let i=1;i<pts.length-1;i++)capFaces.push(0,i+1,i);
    makeMesh(cap,capFaces,porcelain);
  }
  const firstGarmentMesh=model.children.length;
  let waistY=1.01+.047*(p.leg||0)-(garment?.lowRise ? .045 : 0), hipY=.85+.065*(p.leg||0), thighY=.64+.055*(p.leg||0);
  const hipSection=bodySection(positions,indices,arms,hipY);
  const scale=100*stature;
  if(garment?.style==="pants" && design.bootcut){
    // Settle near the intended rise, following the first workable cross-section
    // up or down the pelvis instead of expanding the waistband into a rigid ring.
    const target=2*garment.waist;
    const intended=waistY-(garment.design?.bootcut?.017:0);
    let bestScore=Infinity;
    for(let step=-5;step<=5;step++){
      const y=Math.max(hipY+.024,intended+step*.009);
      const section=bodySection(positions,indices,arms,y);
      if(!section)continue;
      const ease=target-section.perimeter*scale;
      const score=Math.abs(ease-1.1)*.65+Math.abs(step)*.46+Math.max(0,-ease)*.35;
      if(score<bestScore){waistY=y;bestScore=score;}
    }
  }else if(garment?.style==="pants"){
    const girth=bodySection(positions,indices,arms,waistY).perimeter*scale;
    waistY+=clamp((girth-2*garment.waist)/scale*.55,-.028,.05);
  }
  const fit={waistY,hipY,thighY,hipSection,kneeY:.406+.045*(p.leg||0),waist:bodySection(positions,indices,arms,waistY).perimeter*scale,
    hip:hipSection.perimeter*scale,thigh:bodySection(positions,indices,arms,thighY,1).perimeter*scale};
  fit.chest=bodySection(positions,indices,arms,1.20).perimeter*scale;
  fit.shoulder=43*shoulder*stature;
  fit.sleeve=59*armLength*stature;
  const ease=garment?.chest?clamp((garment.chest-fit.chest)/190,garment.fabric?.limit?.002:.012,.22):0;
  model.userData.measurements=fit;
  if(["bag","skirt","shoe"].includes(garment?.style)){
    addCatalogMesh(model,garment,fit,scale,cloth,positions,arms);
  }else if(garment?.style==="pants"){
    if(design.bootcut)addBodyFittedBootcut(model,bodyGeometry,positions,indices,arms,garment,fit,scale,cloth);
    else addFittedTrousers(model,bodyGeometry,positions,indices,arms,garment,fit,scale,cloth);
  }else if(cloth){
    // The body normals give the fabric clearance on all sides of the posed arm.
    const normals = bodyGeometry.attributes.normal;
    const sleeveTop=offShoulder?1.322:1.32;
    const cuffY = Math.max(sleeveTop - .86 * garment.sleeve / (100 * stature), 1.313 - .435 * armLength)-(lapelCoat?.024:0);
    const sleeveVertices = [], sleeveFaces = [];
    const sleeveMaterial=garment.regions?.sleeve;
    const sleeveDesign=sleeveMaterial?designFrom(sleeveMaterial):design;
    const sleeveFabric=sleeveMaterial?fabricBehavior(sleeveMaterial,sleeveDesign):garment.fabric;
    const allowance=sleeveAllowance(sleeveDesign,sleeveFabric,garment.style);
    const upperArms=positions.reduce((sections,_,i)=>{
      if(i%3!==0 || arms[i/3]<.65 || Math.abs(positions[i+1]-1.24)>.025)return sections;
      sections[Math.sign(positions[i])].push(positions[i]);
      return sections;
    },{"-1":[],"1":[]});
    const sleeveVertex = index => {
      const y = positions[index * 3 + 1];
      const section=upperArms[Math.sign(positions[index*3])]||[];
      const reference=section.length?Math.max(...section)-Math.min(...section):.085;
      const extra=garment.sleeveWidth?clamp((garment.sleeveWidth/(100*stature)/Math.PI-reference/2),0,.045):allowance.volume+(design.hood?.012:0);
      const roll=lapelCoat?.008*bell(y,cuffY+.025,.055)+.005*bell(y,1.116,.12):0;
      const clearance=allowance.surface+extra*smooth(cuffY,cuffY+.26,y)+roll;
      return [
        positions[index * 3] + normals.getX(index) * clearance,
        y,
        positions[index * 3 + 2] + normals.getZ(index) * clearance
      ];
    };
    for(let i=0;i<mannequinBase.indices.length;i+=3){
      const triangle = mannequinBase.indices.slice(i,i+3);
      if(design.sleeveLess)break;
      if(triangle.reduce((sum,v)=>sum+arms[v],0)/3 < .30)continue;
      const polygon = [];
      triangle.forEach((index,k)=>{
        const from=sleeveVertex(index), to=sleeveVertex(triangle[(k+1)%3]);
        if(from[1]>=cuffY)polygon.push(from);
        if((from[1]>=cuffY)!==(to[1]>=cuffY)){
          const t=(cuffY-from[1])/(to[1]-from[1]);
          polygon.push(from.map((value,axis)=>value+t*(to[axis]-value)));
        }
      });
      if(offShoulder){
        const above=polygon.splice(0);
        above.forEach((from,k)=>{
          const to=above[(k+1)%above.length],top=sleeveTop;
          if(from[1]<=top)polygon.push(from);
          if((from[1]<=top)!==(to[1]<=top)){
            const t=(top-from[1])/(to[1]-from[1]);
            polygon.push(from.map((v,axis)=>v+t*(to[axis]-v)));
          }
        });
      }
      for(let k=1;k<polygon.length-1;k++){
        const base=sleeveVertices.length/3;
        sleeveVertices.push(...polygon[0],...polygon[k],...polygon[k+1]);
        sleeveFaces.push(base,base+1,base+2);
      }
    }
    // Weld clipped edges before computing normals for a continuous sleeve highlight.
    const welded=[], sleeveIndices=[], seen=new Map();
    for(const index of sleeveFaces){
      const point=sleeveVertices.slice(index*3,index*3+3);
      const key=point.map(value=>Math.round(value*1e6)).join(",");
      if(!seen.has(key)){
        seen.set(key,welded.length/3);
        welded.push(...point);
      }
      sleeveIndices.push(seen.get(key));
    }
    const armSurface=!lapelCoat&&!unifiedHoodie&&(garment.sleevePhoto||sleeveMaterial)?cloth.clone():cloth;
    if(!lapelCoat&&!unifiedHoodie&&(garment.sleevePhoto||(design.hood&&garment.swatch))){
      const map=new T.CanvasTexture(garment.sleevePhoto||garment.swatch);
      map.colorSpace=T.SRGBColorSpace;
      map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
      armSurface.map=map;
      armSurface.color.set(0xffffff);
    }
    if(sleeveMaterial)armSurface.roughness=sleeveDesign.glossy?.42:sleeveDesign.fur?.98:.86;
    const sleeveGeo=makeMesh(welded,sleeveIndices,armSurface);
    model.children.at(-1).userData.sleeve=true;
    if(armSurface.map){
      const uv=[];
      for(let i=0;i<welded.length;i+=3)uv.push((welded[i]+welded[i+2])*12,welded[i+1]*14);
      sleeveGeo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    }
    // Measure each cross section from this particular mannequin to keep the shirt clear of it.
    const shell=[],faces=[],coatUV=[],panels=64;
    const ribHem=design.ribHem&&Number.isFinite(garment.hem);
    const zipperPath=[];
    const neckline=offShoulder?sleeveTop-.006:1.422;
    // Use the sleeve surface of this posed mannequin to locate the underarm join.
    const sleeveJoin=new Map();
    if(offShoulder&&!design.sleeveLess){
      for(let i=0;i<welded.length;i+=3){
        const [x,y,z]=welded.slice(i,i+3);
        if(y<sleeveTop-.105)continue;
        const side=Math.sign(x);
        if(!sleeveJoin.has(side))sleeveJoin.set(side,[]);
        sleeveJoin.get(side).push({x:Math.abs(x),y,z});
      }
    }
    function fittedJoin(side,y,z,x){
      const candidates=sleeveJoin.get(side);
      if(!candidates?.length)return x;
      // The inner sleeve edge changes with shoulder width and arm volume.
      let closest=null,score=Infinity;
      for(const point of candidates){
        const distance=2.5*Math.abs(point.y-y)+Math.abs(point.z-z)+.50*point.x;
        if(distance<score){score=distance;closest=point;}
      }
      return Math.max(x,closest.x+.005);
    }
    const outer=garment.style==="outer", unfastened=outer&&garment.open;
    const splitFront=unfastened||lapelCoat;
    const rows=outer?96:36;
    const shoulderAllowance=clamp(((garment.shoulder??fit.shoulder)-fit.shoulder)/220,-.008,.035);
    const buttons=garment.style==="shirt"&&!design.zip ? new T.MeshStandardMaterial({color:"#eee9e3",roughness:.6}) : null;
    let lastWidth=.17,lastFront=.12,lastBack=.12;
    const sections=[];
    for(let row=rows;row>=0;row--){
      const y=hemY+(neckline-hemY)*row/rows;
      let width=0,front=0,back=0;
      for(let i=0;i<restHeight.length;i++){
        if((lapelCoat && arms[i]>.58)||(y<1.32 && arms[i]>.32)||Math.abs(positions[i*3+1]-y)>.021)continue;
        width=Math.max(width,Math.abs(positions[i*3]));
        front=Math.max(front,positions[i*3+2]);back=Math.max(back,-positions[i*3+2]);
      }
      width=width ? width+.012 : lastWidth;front=front ? front+.018 : lastFront;back=back ? back+.016 : lastBack;
      if(y>=1.08 && y<=1.22) {
        width=Math.max(width,lastWidth-.004);
        front=Math.max(front,lastFront-.003);
        back=Math.max(back,lastBack-.003);
      }
      lastWidth=width;lastFront=front;lastBack=back;
      width+=shoulderAllowance*bell(y,1.31,.063);
      sections.push({row,y,width,front,back});
    }
    // Bridge the waist between the chest and hip so the fabric hangs with ease.
    const midsection=sections.filter(section=>section.y<=1.18&&section.y>=1.00);
    const drapeWidth=Math.max(0,...midsection.map(section=>section.width))*.97;
    const drapeFront=Math.max(0,...midsection.map(section=>section.front))*.94;
    const drapeBack=Math.max(0,...midsection.map(section=>section.back))*.94;
    const placket=[], placketFaces=[];
    const torsoSlices=new Map();
    function clearTorso(x,z,y){
      const level=Math.round(y*180);
      if(!torsoSlices.has(level))torsoSlices.set(level,bodySection(positions,indices,arms,level/180)?.hull);
      const hull=torsoSlices.get(level);
      if(!hull)return 1;
      let ratio=1;
      for(let i=0;i<hull.length;i++){
        const [ax,az]=hull[i],[bx,bz]=hull[(i+1)%hull.length];
        const dx=bx-ax,dz=bz-az,det=x*dz-z*dx;
        if(Math.abs(det)<1e-8)continue;
        const edge=(ax*z-az*x)/det;
        if(edge>=0&&edge<=1)ratio=Math.max(ratio,(ax*dz-az*dx)/det+.055);
      }
      return ratio;
    }
    for(const [index,section] of sections.entries()){
      const {row,y}=section;
      const neighbors=sections.slice(Math.max(0,index-2),index+3);
      const settle=dimension=>Math.max(section[dimension],
        neighbors.reduce((sum,neighbor)=>sum+neighbor[dimension],0)/neighbors.length);
      const drape=smooth(hemY,hemY+.06,y)*(1-smooth(1.16,1.27,y));
      let width=settle("width")+drape*Math.max(0,drapeWidth-settle("width"));
      let front=settle("front")+drape*Math.max(0,drapeFront-settle("front"));
      let back=settle("back")+drape*Math.max(0,drapeBack-settle("back"));
      if(!lapelCoat && (["dress","outer"].includes(garment.style)||garment.waist||garment.hem)){
        const chestFlat=garment.chest/2,waistFlat=garment.waist??chestFlat,hemFlat=garment.hem??waistFlat;
        const t=smooth(hemY,1,y),v=smooth(1,1.22,y);
        const flat=(hemFlat+(waistFlat-hemFlat)*t)*(1-v)+chestFlat*v;
        const radius=flat/(100*stature*Math.PI);
        width=Math.max(width,1.18*radius);front=Math.max(front,.80*radius);back=Math.max(back,.80*radius);
      }
      if(ribHem){
        const band=smooth(hemY+.025,hemY+.11,y);
        const chestR=garment.chest/(scale*2*Math.PI);
        const hemR=garment.hem/(scale*Math.PI);
        const natural=bodySection(positions,indices,arms,y);
        const r=hemR+(chestR-hemR)*band;
        const baseWidth=natural?Math.max(-natural.left,natural.right):.135;
        width=Math.max(baseWidth+.009,r*1.06);
        front=Math.max((natural?.front??.10)+.009,r*.76);
        back=Math.max(-(natural?.back??-.09)+.009,r*.69);
      }
      if(lapelCoat){
        // The flat widths provide the cloth budget. Vertical folds retain
        // part of the hem width, so the edge is softer than a stretched tube.
        const fall=1-smooth(hemY,1.02,y);
        const chest=smooth(1.02,1.23,y);
        const flat=(garment.hem??60)*fall+(garment.waist??55)*(1-fall)*(1-chest)+
          garment.chest*.5*(1-fall)*chest;
        const radius=flat/(scale*Math.PI);
        const torsoWidth=Math.max(.12,fit.hipSection.right,-fit.hipSection.left);
        const fittedWidth=settle("width");
        const upper=smooth(1.06,1.29,y);
        width=Math.max(radius*1.04,torsoWidth+.010,
          fittedWidth*upper+(torsoWidth+.009)*(1-upper));
        front=Math.max(radius*.71,settle("front")*upper);
        back=Math.max(radius*.68,-fit.hipSection.back+.009,settle("back")*upper);
      }
      const opening=smooth(offShoulder?1.19:1.27,neckline,y);
      if(buttons && row<rows-3){
        const i=placket.length/3, z=front*(1+ease)+.002;
        placket.push(-.010,y,z,.010,y,z);
        if(i)placketFaces.push(i-2,i,i-1,i-1,i,i+1);
      }
      if(buttons && row>=3 && row<=28 && (row-3)%5===0){
        const button=new T.Mesh(new T.SphereGeometry(.0034,12,8),buttons);
        button.position.set(0,y,front*(1+ease)+.001);
        model.add(button);
      }
      for(let c=0;c<panels;c++){
        const lapelOpening=lapelCoat?smooth(1.16,1.39,y)*.62:0;
        const gap=unfastened ? (lapelCoat?.25:.30)+.20*(1-smooth(hemY,1.20,y))+
          Math.max(.13*opening,lapelOpening) : lapelOpening;
        const angle=splitFront?Math.PI/2+gap+(2*Math.PI-2*gap)*c/(panels-1):c*2*Math.PI/panels,cs=Math.cos(angle),sn=Math.sin(angle);
        const power=v=>Math.sign(v)*Math.abs(v)**(outer?.90:.68);
        const shoulderSlope=offShoulder?0:smooth(design.hood?1.27:lapelCoat?1.323:outer?1.345:1.365,neckline,y);
        const shellEase=design.hood||lapelCoat?0:ease;
        const rimWidth=width*(1+shellEase)*(1-shoulderSlope)+(garment.style==="outer"&&garment.neck?garment.neck/(200*stature):.061)*shoulderSlope;
        const rimDepth=(sn>0?front:back)*(1+shellEase)*(1-shoulderSlope)+.062*shoulderSlope;
        const pleat=outer ? (ribHem?.004:.009)*(1-smooth(hemY,1.26,y))*Math.cos(7*angle+1.8*y) : 0;
        const flow=lapelCoat?(1-smooth(.94,1.31,y))*(.014*Math.cos(5*angle+.32*y)+
          .007*Math.sin(9*angle-1.10*y)) : pleat;
        const x = (rimWidth+flow+(outer?(lapelCoat?.004:.012)*bell(y,1.345,.044):0))*power(cs);
        const edge=Math.min(c,panels-1-c);
        const lapelRoll=lapelCoat?smooth(1.14,1.245,y)*(1-smooth(1.355,neckline,y))*.014*bell(edge,4,3.5):0;
        const z = (rimDepth+flow)*power(sn)+lapelRoll;
        const neckDip = opening * Math.max(0,sn)**2 * (offShoulder ? .075 : buttons ? .035 : .022);
        const shirttail = buttons ? .023*cs*cs*(1-smooth(0,5,row)) : 0;
        const pointedHem=design.vHem ? .024*Math.max(0,sn)**3*(1-smooth(0,6,row)) : 0;
        const hemRipple=lapelCoat?(1-smooth(0,9,row))*(.013*Math.cos(5*angle+.4)+
          .008*Math.sin(3*angle)+.010*Math.abs(cs)**3):0;
        const surfaceY=y-neckDip+shirttail-pointedHem+hemRipple;
        const clearance=(offShoulder||lapelCoat)?clearTorso(x,z,surfaceY):1;
        const side=Math.sign(x);
        const joinWeight=offShoulder?Math.abs(cs)**9*smooth(sleeveTop-.107,sleeveTop-.035,surfaceY):0;
        const fittedX=Math.abs(x*clearance);
        const joinedX=fittedX+joinWeight*(fittedJoin(side,surfaceY,z*clearance,fittedX)-fittedX);
        shell.push(side*joinedX,surfaceY,z*clearance);
        if(lapelCoat)coatUV.push(c/(panels-1)*5.6,(surfaceY-hemY)*2.7);
        if(design.zip&&!unfastened&&c===panels/4)zipperPath.push(new T.Vector3(0,surfaceY,z*clearance+.002));
        if(row<rows && !(splitFront && c===panels-1)){const a=(rows-row-1)*panels+c,b=(rows-row-1)*panels+(c+1)%panels;faces.push(a,b,a+panels,b,b+panels,a+panels);}
      }
    }
    if(design.hood){
      const hood=new T.SphereGeometry(1,40,24);
      hood.scale(.100,.062,.053);
      hood.rotateX(-.35);
      hood.translate(0,1.36,-.115);
      makeMesh(Array.from(hood.attributes.position.array),Array.from(hood.index.array),cloth);
      hood.dispose();
    }
    const torsoGeometry=makeMesh(shell,faces,cloth);
    if(lapelCoat)torsoGeometry.setAttribute("uv",new T.Float32BufferAttribute(coatUV,2));
    model.children.at(-1).userData.torso=true;
    if(zipperPath.length>2){
      const zip=new T.TubeGeometry(new T.CatmullRomCurve3(zipperPath),48,.0019,6,false);
      const trim=new T.MeshStandardMaterial({color:0x343640,roughness:.61});
      const mesh=new T.Mesh(zip,trim);
      mesh.userData.fixedTrim=true;model.add(mesh);
    }
    if(ribHem){
      const torso=model.children.find(mesh=>mesh.userData.torso);
      const knit=new T.MeshStandardMaterial({color:new T.Color(garment.color).multiplyScalar(.70),roughness:.98,side:T.DoubleSide});
      torso.material=[cloth,knit];
      const g=torso.geometry;
      const rowLength=(panels-(unfastened?1:0))*6;
      const bottomCount=rowLength*4;
      g.addGroup(0,g.index.count-bottomCount,0);
      g.addGroup(g.index.count-bottomCount,bottomCount,1);
    }
    if(buttons){
      const trim=new T.MeshStandardMaterial({color:new T.Color(garment.color).multiplyScalar(.91),roughness:.9,side:T.DoubleSide});
      makeMesh(placket,placketFaces,trim);
      const collar=[], collarFaces=[];
      for(const side of [-1,1]){
        const i=collar.length/3;
        collar.push(side*.017,1.394,.072, side*.047,1.413,.022,
          side*.082,1.363,.097, side*.039,1.316,.123);
        collarFaces.push(i,i+1,i+2,i,i+2,i+3);
      }
      makeMesh(collar,collarFaces,trim);
    }
  }
  if(lapelCoat){
    coatPileMaterial(model.children.slice(firstGarmentMesh),garment.swatch);
    cloth.dispose();
  }else if(unifiedHoodie){
    const stripe=new T.Texture(garment.swatch);
    stripe.colorSpace=T.SRGBColorSpace;stripe.wrapS=stripe.wrapT=T.RepeatWrapping;stripe.needsUpdate=true;stripe.anisotropy=8;
    cloth.map=stripe;cloth.color.set(0xbabcc6);
    for(const mesh of model.children.slice(firstGarmentMesh)){
      if(mesh.userData.fixedTrim)continue;
      const vertices=mesh.geometry.attributes.position,uv=[];
      for(let i=0;i<vertices.count;i++)uv.push(vertices.getX(i)*4,(vertices.getY(i)-hemY)*5);
      mesh.geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      if(mesh.userData.sleeve){
        // Keep the stripe pitch consistent around bent sleeves and the torso.
        mesh.material=cloth;
      }
    }
  }else if(garment?.style!=="pants" && (garment?.frontImage || garment?.backImage)){
    const meshes=model.children.slice(firstGarmentMesh);
    const bounds=new T.Box3();
    meshes.forEach(mesh=>bounds.expandByObject(mesh));
    const width=Math.max(.01,bounds.max.x-bounds.min.x),height=Math.max(.01,bounds.max.y-bounds.min.y);
    function photoMaterial(image){
      if(!image)return cloth;
      const texture=new T.Texture(image);texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;
      return new T.MeshStandardMaterial({map:texture,side:T.DoubleSide,roughness});
    }
    let pile;
    if(garment.swatch){
      const tile=document.createElement("canvas");tile.width=tile.height=256;
      const img=garment.swatch,ctx=tile.getContext("2d");
      ctx.drawImage(img,img.width*.22,img.height*.23,img.width*.26,img.height*.23,0,0,256,256);
      pile=new T.CanvasTexture(tile);pile.wrapS=pile.wrapT=T.MirroredRepeatWrapping;
      pile.repeat.set(5,10);
    }
    const front=photoMaterial(garment.frontImage),back=photoMaterial(garment.backImage);
    const sideMaterial=pile?new T.MeshPhysicalMaterial({map:pile,color:0x777370,sheen:.18,sheenColor:0x625958,roughness:.9,side:T.DoubleSide}):null;
    for(const material of [front,back])if(pile && material!==cloth){material.bumpMap=pile;material.bumpScale=.0016;}
    for(const mesh of meshes){
      if(mesh.userData.fixedTrim)continue;
      if(mesh.userData.sleeve&&(garment.sleevePhoto||(design.hood&&garment.swatch)))continue;
      if(offShoulder&&!mesh.userData.torso&&(garment.frontPanel||garment.backPanel))continue;
      const separate=offShoulder&&mesh.userData.torso&&(garment.frontPanel||garment.backPanel);
      const meshBounds=separate?new T.Box3().setFromObject(mesh):bounds;
      const meshWidth=Math.max(.01,meshBounds.max.x-meshBounds.min.x),meshHeight=Math.max(.01,meshBounds.max.y-meshBounds.min.y);
      const geometry=mesh.geometry;
      const xyz=geometry.attributes.position;
      const index=geometry.index.array;
      const verts=[],normals=[],uv=[],frontIds=[],backIds=[],sideIds=[];
      for(let i=0;i<index.length;i+=3){
        const points=[index[i],index[i+1],index[i+2]].map(j=>new T.Vector3().fromBufferAttribute(xyz,j).add(mesh.position));
        const normal=new T.Vector3().subVectors(points[1],points[0]).cross(new T.Vector3().subVectors(points[2],points[0]));
        const isFront=normal.z>=0;
        const sideFace=sideMaterial && Math.abs(normal.x)>Math.abs(normal.z)*1.45;
        for(const [k,v] of points.entries()){
          const j=index[i+k],n=geometry.attributes.normal;
          normals.push(n.getX(j),n.getY(j),n.getZ(j));
          (sideFace?sideIds:isFront?frontIds:backIds).push(verts.length/3);
          verts.push(v.x,v.y,v.z);
          const u=clamp((v.x-meshBounds.min.x)/meshWidth,.02,.98);
          uv.push(sideFace?v.z/width+.5:isFront?u:1-u,(v.y-meshBounds.min.y)/meshHeight);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(verts,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      g.setAttribute("normal",new T.Float32BufferAttribute(normals,3));g.setIndex(frontIds.concat(backIds,sideIds));g.addGroup(0,frontIds.length,0);g.addGroup(frontIds.length,backIds.length,1);if(sideIds.length)g.addGroup(frontIds.length+backIds.length,sideIds.length,2);
      mesh.position.set(0,0,0);mesh.geometry=g;geometry.dispose();const facesMaterial=separate?[garment.frontPanel?photoMaterial(garment.frontPanel):front,garment.backPanel?photoMaterial(garment.backPanel):back]:[front,back];
      mesh.material=sideMaterial?[...facesMaterial,sideMaterial]:facesMaterial;
      const collar=garment.regions?.collar;
      if(mesh.userData.torso&&collar){
        const collarDesign=designFrom(collar);
        const surfaces=mesh.material;
        const original=[...g.groups];
        g.clearGroups();
        for(const group of original){
          const trim=surfaces[group.materialIndex].clone();
          trim.roughness=collarDesign.glossy?.38:collarDesign.fur?.99:.92;
          const trimIndex=surfaces.push(trim)-1;
          const top=meshBounds.max.y-.044;
          for(let i=group.start;i<group.start+group.count;i+=3){
            const high=[0,1,2].every(k=>verts[g.index.getX(i+k)*3+1]>top);
            const materialIndex=high?trimIndex:group.materialIndex;
            const previous=g.groups.at(-1);
            if(previous?.materialIndex===materialIndex)previous.count+=3;
            else g.addGroup(i,3,materialIndex);
          }
        }
      }
    }
  }
  const coveredBody=bodyGeometry.index;
  const garmentMeshes=model.children.slice(firstGarmentMesh);
  model.userData.showGarment=(visible)=>{
    bodyGeometry.setIndex(visible?coveredBody:uncoveredBody);
    garmentMeshes.forEach(mesh=>{mesh.visible=visible;});
  };
  model.scale.setScalar(stature);
  return model;
}
