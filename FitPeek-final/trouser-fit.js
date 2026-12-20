// Intersect the posed mesh with a horizontal plane. A tape measure follows the
// convex envelope rather than dipping into the crease between the buttocks.
function bodySection(points,indices,arms,y,side=0){
  const hits=[];
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(arms[a]+arms[b]+arms[c]>.8)continue;
    for(const [v,w] of [[a,b],[b,c],[c,a]]){
      const h=points[3*v+1],k=points[3*w+1];
      if((h<y)===(k<y))continue;
      const t=(y-h)/(k-h);
      const x=points[3*v]+t*(points[3*w]-points[3*v]);
      if(side && x*side<=0)continue;
      hits.push([x,points[3*v+2]+t*(points[3*w+2]-points[3*v+2])]);
    }
  }
  hits.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  if(!hits.length)return null;
  function chain(list){
    const h=[];
    for(const q of list){
      while(h.length>1){
        const a=h.at(-2),b=h.at(-1);
        if((b[0]-a[0])*(q[1]-a[1])>(b[1]-a[1])*(q[0]-a[0]))break;
        h.pop();
      }
      h.push(q);
    }
    h.pop();return h;
  }
  const hull=chain(hits).concat(chain([...hits].reverse()));
  const perimeter=hull.reduce((n,q,i)=>{const b=hull[(i+1)%hull.length];return n+Math.hypot(q[0]-b[0],q[1]-b[1]);},0);
  const xs=hull.map(q=>q[0]),zs=hull.map(q=>q[1]);
  return {hull,perimeter,left:Math.min(...xs),right:Math.max(...xs),back:Math.min(...zs),front:Math.max(...zs)};
}

// Measure from each slice's own centre to the actual 3D contour.
function contourRadius(section,cx,cz,x,z){
  let radius=0;
  const hull=section.hull;
  for(let i=0;i<hull.length;i++){
    const [ax,az]=hull[i], [bx,bz]=hull[(i+1)%hull.length];
    const dx=bx-ax,dz=bz-az, divisor=x*dz-z*dx;
    if(Math.abs(divisor)<1e-8)continue;
    const edge=((ax-cx)*z-(az-cz)*x)/divisor;
    if(edge>=0 && edge<=1)radius=Math.max(radius,((ax-cx)*dz-(az-cz)*dx)/divisor);
  }
  return radius;
}

// Estimate whether the fly can close at the stored body's waistband and seat.
function trouserClosure(garment,fit,scale){
  const give=garment.fabric?.limit||0;
  const waistShortfall=Math.max(0,fit.waist-2*garment.waist*(1+give));
  const hipShortfall=Math.max(0,fit.hip-2*garment.hip*(1+give));
  const openWidth=waistShortfall>1.5 ? Math.min(.095,waistShortfall/scale*.72) : 0;
  return {waistShortfall,hipShortfall,openWidth};
}

// Hide covered faces for display, keeping vertex positions and the fly opening intact.
function maskTrouserBody(bodyMesh,positions,indices,arms,waist,hem,closure){
  const exposed=[];
  for(let i=0;i<indices.length;i+=3){
    const tri=[indices[i],indices[i+1],indices[i+2]];
    const inOpening=closure.openWidth&&tri.some(v=>
      Math.abs(positions[3*v])<closure.openWidth/2+.025 &&
      positions[3*v+1]>waist-.12 && positions[3*v+2]>.018);
    if(!inOpening&&tri.every(v=>arms[v]<.25 && positions[3*v+1]>hem+.003 && positions[3*v+1]<waist-.003))continue;
    exposed.push(...tri);
  }
  bodyMesh.setIndex(exposed);
}

// Build a continuous fabric surface around each leg. The flat-lay supplies
// front/back detail, while its unobstructed denim supplies the outer/inner panels.
function trouserSurface(g,side,mergeRows,cloth){
  if(!g.frontImage && !g.backImage)return cloth;
  const sources=[g.frontImage,g.backImage];
  const read=image=>{
    if(!image)return null;
    const canvas=document.createElement("canvas");canvas.width=512;canvas.height=640;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    ctx.drawImage(image,0,0,512,640);
    return ctx.getImageData(0,0,512,640).data;
  };
  const panels=sources.map(read);
  const fabric=panels[0]||panels[1];
  const canvas=document.createElement("canvas");canvas.width=240;canvas.height=640;
  const ctx=canvas.getContext("2d");
  const atlas=ctx.createImageData(canvas.width,canvas.height);
  const color=new THREE.Color(g.color);
  const fallback=color.getRGB(new THREE.Color(),THREE.SRGBColorSpace);
  const base=[fallback.r*255,fallback.g*255,fallback.b*255];
  const sideOffset=side===1?256:0;
  const sampleOffset=panels[0] ? sideOffset : 256-sideOffset;
  const angular=Array.from({length:canvas.width},(_,i)=>{
    const t=i/(canvas.width-1), angle=t*2*Math.PI;
    const sin=Math.sin(angle),cos=Math.cos(angle);
    const visible=Math.max(0,Math.min(1,(Math.abs(cos)-.18)/.42));
    const seamDistance=Math.min(Math.abs(t-.25),Math.abs(t-.75));
    const seam=.92-.09*Math.exp(-((seamDistance/.008)**2));
    return {t,sin,cos,detail:visible*visible*(3-2*visible),seam};
  });
  for(let y=0;y<canvas.height;y++){
    const merge=mergeRows(1-y/(canvas.height-1));
    for(let i=0;i<angular.length;i++){
      const {sin,cos,detail,seam}=angular[i];
      const span=(1-merge)*(1+sin)/2+merge*Math.max(0,sin);
      const frontX=Math.round(256+side*(8+span*239));
      const panel=panels[cos>=0?0:1];
      const photo=(y*512+(cos>=0?frontX:511-frontX))*4;
      // Mirror repeat a fabric swatch to avoid bands at the tile boundaries.
      const tileX=i%72,tileY=y%88;
      const textile=((448+Math.min(tileY,87-tileY))*512+
        sampleOffset+83+Math.min(tileX,71-tileX))*4;
      const out=(y*canvas.width+i)*4;
      const weight=panel?detail:0;
      for(let c=0;c<3;c++)atlas.data[out+c]=(panel?.[photo+c]??base[c])*weight+
        fabric[textile+c]*seam*(1-weight);
      atlas.data[out+3]=255;
    }
  }
  ctx.putImageData(atlas,0,0);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return new THREE.MeshStandardMaterial({map,roughness:.94,side:THREE.DoubleSide});
}

function trousersMesh(model,points,uv,indices,material){
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // U=0 and U=1 share the same surface and must share normals.
  const normals=geometry.getAttribute("normal");
  const stride=49;
  for(let a=0;a<normals.count;a+=stride){
    const b=a+stride-1;
    const normal=new THREE.Vector3(normals.getX(a)+normals.getX(b),
      normals.getY(a)+normals.getY(b),normals.getZ(a)+normals.getZ(b)).normalize();
    normals.setXYZ(a,normal.x,normal.y,normal.z);
    normals.setXYZ(b,normal.x,normal.y,normal.z);
  }
  model.add(new THREE.Mesh(geometry,material));
}

function smoothBaggySeat(points,heights,segments,hipY,crotch,side){
  const stride=segments+1, rear=segments/2;
  const rearIndex=row=>(row*stride+rear)*3+2;
  const settleY=Math.min(hipY-.22,crotch-.15);
  const lower=heights.findIndex(y=>y>=settleY);
  let upper=heights.findIndex(y=>y>=Math.max(crotch,hipY-.045));
  if(lower<0||upper<=lower)return;
  for(let row=upper+1;row<heights.length;row++){
    if(points[rearIndex(row)]<points[rearIndex(upper)])upper=row;
  }
  const diagonal=(row,k)=>{
    const index=(row*stride+k)*3;
    return side*points[index]-points[index+2];
  };
  const diagonalSupport=row=>{
    let peak=segments/4;
    for(let k=peak+1;k<=rear;k++)if(diagonal(row,k)>diagonal(row,peak))peak=k;
    return peak;
  };
  const lowerZ=points[rearIndex(lower)],upperZ=points[rearIndex(upper)];
  const lowerDiagonal=diagonal(lower,diagonalSupport(lower));
  const upperDiagonal=diagonal(upper,diagonalSupport(upper));
  const length=heights[upper]-heights[lower];
  // Bridge the hollow using the actual hanging leg and seat as endpoints.
  for(let row=lower+1;row<upper;row++){
    const t=(heights[row]-heights[lower])/length;
    const ease=t*t*(3-2*t);
    const inset=Math.max(0,points[rearIndex(row)]-(lowerZ+(upperZ-lowerZ)*ease));
    for(let k=segments/4+1;k<3*segments/4;k++){
      const angle=k*2*Math.PI/segments;
      const weight=Math.cos(angle)**2;
      const index=(row*stride+k)*3;
      points[index+2]-=inset*weight;
    }
    // Let the rear quarter hang continuously in a three-quarter view too,
    // while preserving the side seam and the joined centre-back seam.
    const peak=diagonalSupport(row);
    const target=lowerDiagonal+(upperDiagonal-lowerDiagonal)*ease;
    const quarterInset=Math.max(0,target-diagonal(row,peak));
    const peakWeight=Math.sin(4*Math.PI*peak/segments)**2;
    for(let k=segments/4+1;k<rear;k++){
      const weight=Math.sin(4*Math.PI*k/segments)**2;
      const shift=quarterInset*.5*weight/Math.max(.55,peakWeight);
      const index=(row*stride+k)*3;
      points[index]+=side*shift;
      points[index+2]-=shift;
    }
  }
}

function addFittedTrousers(model,bodyMesh,positions,indices,arms,g,fit,scale,cloth){
  const T=THREE, lerp=(a,b,t)=>a+(b-a)*t, clamp=t=>Math.max(0,Math.min(1,t));
  const blend=t=>{t=clamp(t);return t*t*(3-2*t);};
  const waist=fit.waistY,freeHem=waist-g.length/scale;
  const surplus=Math.max(0,.055-freeHem);
  const hem=Math.max(.014,freeHem+.28*surplus);
  const crotch=Math.max(hem+.02,waist-Math.max(.14,Math.min(.43,g.rise/scale)));
  const closure=trouserClosure(g,fit,scale);
  fit.trouserDrape={...closure,hemAboveFloor:freeHem*scale,excessLength:surplus*scale};
  maskTrouserBody(bodyMesh,positions,indices,arms,waist,hem,closure);
  // Both legs share the centre-front and centre-back seam from the fork up.
  const waistExtra=Math.max(0,(g.waist*2-fit.waist)/scale)/(2*Math.PI);
  const seatExtra=Math.max(0,(g.hip*2-fit.hip)/scale)/(2*Math.PI);
  const releaseY=Math.min(waist-.025,Math.max(crotch+.025,fit.hipY-.045));
  const releaseSection=g.baggy?bodySection(positions,indices,arms,releaseY):null;
  const ys=[hem,waist,crotch,Math.min(waist,crotch+.065),...(releaseSection?[releaseY]:[])];
  for(let i=1;i<64;i++)ys.push(lerp(hem,waist,i/64));
  const heights=[...new Set(ys)].sort((a,b)=>a-b);
  const beltSection=bodySection(positions,indices,arms,waist);
  const upperSections=heights.map(y=>y>=crotch?bodySection(positions,indices,arms,y):null);
  for(const side of [-1,1]){
    const points=[],uv=[],faces=[],N=48;
    const thigh=bodySection(positions,indices,arms,fit.thighY,side);
    const ankleSection=bodySection(positions,indices,arms,.115,side)||thigh;
    const kneeSection=releaseSection?bodySection(positions,indices,arms,fit.kneeY,side)||thigh:null;
    const foot=releaseSection?bodySection(positions,indices,arms,.037,side):null;
    const cuff=g.hem/scale/Math.PI;
    const topRadius=Math.max((thigh.right-thigh.left)/2+.008,(g.thigh || g.hip*(g.baggy ? .64 : .57))/scale/Math.PI);
    heights.forEach((y,r)=>{
      const upper=upperSections[r];
      const upperCenter=upper?(upper.front+upper.back)/2:0;
      const upperBlend=blend((y-crotch)/Math.max(.025,(releaseSection?releaseY:fit.hipY)-crotch));
      const leg=bodySection(positions,indices,arms,Math.max(.10,Math.min(y,fit.thighY)),side)||thigh;
      const merge=blend((y-(crotch-.085))/.085);
      const seat=fit.hipSection;
      const toHip=blend((y-crotch)/(fit.hipY-crotch || .01));
      const belt=blend((y-fit.hipY)/(waist-fit.hipY));
      const extra=releaseSection?.004:lerp(seatExtra,waistExtra,belt)+.005;
      const u=clamp((y-hem)/Math.max(.05,crotch-hem));
      let half=Math.max((leg.right-leg.left)/2+.005,lerp(cuff,topRadius,u));
      const naturalDepth=Math.max((leg.front-leg.back)/2+.006,lerp(cuff*.88,topRadius*.93,u));
      let cx=Math.max(half*.92,Math.abs((leg.left+leg.right)/2));
      const center=(leg.front+leg.back)/2;
      let rear=center-naturalDepth,frontEdge=center+naturalDepth;
      let seatAllowance=seatExtra;
      if(releaseSection){
        // Hang the outside seam from the fitted seat to the measured cuff.
        // Keep width and placement coupled so leg contours do not push the
        // whole trouser sideways at the base of the seat.
        seatAllowance=Math.min(.008,seatExtra*.35);
        const seatEdge=Math.max(Math.abs(seat.left),seat.right)+seatAllowance+.005;
        const cuffCenter=Math.abs((ankleSection.left+ankleSection.right)/2);
        const outerRail=lerp(cuffCenter+cuff,seatEdge,u);
        const legOuter=side>0?leg.right:-leg.left;
        const legInner=side>0?leg.left:-leg.right;
        const outside=Math.max(legOuter+.005,outerRail);
        const inside=Math.max(.004,Math.min(legInner-.005,outside-2*lerp(cuff,topRadius,u)));
        cx=(outside+inside)/2;
        half=(outside-inside)/2;

        const fall=clamp((releaseY-y)/Math.max(.08,releaseY-hem));
        const releaseCenter=(releaseSection.front+releaseSection.back)/2;
        const kneeCenter=(kneeSection.front+kneeSection.back)/2;
        const ankleCenter=(ankleSection.front+ankleSection.back)/2;
        const hangingCenter=lerp(releaseCenter,lerp(kneeCenter,ankleCenter,.35),blend(fall));
        const releaseDepth=(releaseSection.front-releaseSection.back)/2+.004;
        const bodyDepth=(leg.front-leg.back)/2+.004;
        const hangingDepth=Math.max(bodyDepth,lerp(releaseDepth,cuff*.91,blend(fall*1.23)));
        rear=Math.min(leg.back-.004,hangingCenter-hangingDepth);
        frontEdge=Math.max(leg.front+.004,hangingCenter+hangingDepth);
      }else{
        const hang=clamp((y-hem)/Math.max(.1,fit.hipY-hem));
        const rail=lerp(ankleSection.back-.017,seat.back-Math.min(.020,seatExtra)-.004,hang**1.20);
        rear=Math.min(rear,rail);
      }
      const weight=releaseSection?1:.62;
      const cz=lerp(center,(rear+frontEdge)/2,weight);
      const depth=lerp(naturalDepth,(frontEdge-rear)/2,weight);
      const seatWidth=Math.max(Math.abs(seat.left),seat.right);
      const outer=lerp(lerp(cx+half,seatWidth+seatAllowance+.006,toHip),
        Math.max(Math.abs(beltSection.left),beltSection.right)+waistExtra+.006,belt);
      const frontZ=lerp(lerp(cz+depth,seat.front+extra,toHip),beltSection.front+extra,belt);
      const backZ=lerp(lerp(cz-depth,seat.back-extra,toHip),beltSection.back-extra,belt);
      const contact=releaseSection
        ? .0035+lerp(seatAllowance,Math.min(.003,waistExtra*.25),belt)
        : lerp(Math.min(.016,seatExtra),Math.min(.007,waistExtra),belt)+.004;
      for(let k=0;k<=N;k++){
        const t=k/N,angle=2*Math.PI*t;
        const sin=Math.sin(angle),cos=Math.cos(angle);
        const frontFacing=Math.max(0,cos);
        const ankle=Math.exp(-(((y-hem)/.135)**2));
        const slack=Math.max(0,(2*Math.PI*half-leg.perimeter)/(2*Math.PI));
        const vertical=Math.cos(3*angle+side*.55+1.7*u);
        const breakWave=Math.sin((y-hem)*65+1.3*Math.cos(angle)+side*.45);
        const tension=g.fabric?.limit?Math.min(1,Math.max(0,fit.thigh-(g.thigh||g.hip*.6)*2)/Math.max(1,fit.thigh*g.fabric.limit)):0;
        const fold=releaseSection
          ? Math.min(.003,slack*.15)*vertical
          : (1-merge)*(1-.7*tension)*(Math.min(.0045,slack*.29)*vertical+
            ankle*Math.min(.016,surplus*.16)*breakWave);
        const nearHem=y-hem;
        const instepBreak=releaseSection
          ? Math.min(.015,surplus*.12)*Math.exp(-(((nearHem-.044)/.036)**2))*frontFacing**3
          : 0;
        const footClearance=foot?Math.max(0,foot.front-.038-(cz+depth)):0;
        const hemDip=releaseSection
          ? Math.min(.022,surplus*.17)*Math.exp(-((nearHem/.048)**2))*frontFacing**2
          : ankle*Math.min(.014,surplus*.15)*Math.sin(2*angle+side);
        // First half of the loop runs from front crease around the outer seam.
        const lx=cx+(half+fold)*sin;
        const lz=cz+(depth+fold)*cos+instepBreak+footClearance*ankle*frontFacing**3;
        const upperRadius=upper?contourRadius(upper,0,upperCenter,side*sin,cos)+contact:0;
        const originalX=t<=.5?outer*sin:0;
        const originalZ=(frontZ+backZ)/2+(frontZ-backZ)/2*cos;
        const opening=closure.openWidth*.5*blend((y-waist+.12)/.12)*Math.max(0,cos)**8;
        const px=lerp(originalX,t<=.5?upperRadius*sin:0,upperBlend)+opening;
        const pz=lerp(originalZ,upperCenter+upperRadius*cos,upperBlend);
        points.push(side*lerp(lx,px,merge),y+hemDip,lerp(lz,pz,merge));
        uv.push(t,(y-hem)/(waist-hem));
        if(!r||k===N|| (heights[r-1]>=crotch && k>=N/2))continue;
        const a=(r-1)*(N+1)+k,b=a+N+1;
        if(side===1)faces.push(a,a+1,b,b,a+1,b+1);
        else faces.push(a,b,a+1,b,b+1,a+1);
      }
    });
    if(releaseSection)smoothBaggySeat(points,heights,N,fit.hipY,crotch,side);
    const material=trouserSurface(g,side,v=>blend((lerp(hem,waist,v)-crotch+.085)/.085),cloth);
    trousersMesh(model,points,uv,faces,material);
  }
}

function addBodyFittedBootcut(model,bodyMesh,positions,indices,arms,g,fit,scale,cloth){
  const T=THREE, lerp=(a,b,t)=>a+(b-a)*t, clamp=t=>Math.max(0,Math.min(1,t));
  const blend=t=>{t=clamp(t);return t*t*(3-2*t);};
  const waist=fit.waistY;
  const freeHem=waist-g.length/scale;
  const floorClearance=.030;
  const surplus=Math.max(0,floorClearance-freeHem);
  const hem=Math.max(floorClearance,freeHem);
  const crotch=Math.max(hem+.08,waist-Math.max(.14,Math.min(.37,g.rise/scale*.88)));
  const knee=Math.max(hem+.04,Math.min(crotch-.04,fit.kneeY));
  const closure=trouserClosure(g,fit,scale);
  const tension=clamp(Math.max(closure.waistShortfall,closure.hipShortfall)/9);
  fit.trouserDrape={...closure,hemAboveFloor:freeHem*scale,excessLength:surplus*scale};
  maskTrouserBody(bodyMesh,positions,indices,arms,waist,hem,closure);
  const rows=64, segments=48;
  const heights=[...new Set([waist,hem,crotch,knee,
    ...Array.from({length:rows-1},(_,i)=>lerp(hem,waist,(i+1)/rows))])].sort((a,b)=>a-b);

  const seatSections=heights.map(y=>y>=crotch-.05?bodySection(positions,indices,arms,y):null);
  const cuffRadius=g.hem/(scale*Math.PI);
  for(const side of [-1,1]){
    const points=[],uv=[],faces=[];
    const thigh=bodySection(positions,indices,arms,fit.thighY,side);
    if(!thigh)continue;
    const foot=bodySection(positions,indices,arms,.045,side);
    const legSections=heights.map(y=>bodySection(positions,indices,arms,
      Math.max(.075,Math.min(y,fit.thighY+.035)),side)||thigh);
    const thighEase=g.thigh?Math.max(0,2*g.thigh/scale-thigh.perimeter):0;
    heights.forEach((y,r)=>{
      const leg=legSections[r];
      const lower=legSections[Math.max(0,r-3)],upper=legSections[Math.min(legSections.length-1,r+3)];
      const seat=seatSections[r];
      const cx=(leg.left+leg.right)/2,cz=(leg.front+leg.back)/2;
      const merge=seat ? blend((y-crotch+.05)/.05) : 0;
      const release=1-blend((y-hem)/(knee-hem));
      const aboveKnee=blend((y-knee)/(crotch-knee));
      // Excess cloth can fold around the thigh. Keep its relaxed offset narrow
      // at the fitted knee and let the measured hem open below that contact point.
      const contact=.0045+Math.min(.009,thighEase/(2*Math.PI)*.6)*aboveKnee;
      const cuffX=cuffRadius*1.10,cuffZ=cuffRadius*.89;
      const aboveHem=y-hem;
      const ankle=Math.exp(-((aboveHem/.072)**2));
      const breakAtAnkle=Math.min(1,aboveHem/.024)*Math.exp(-((aboveHem/.105)**2));
      const drape=Math.min(.010,surplus*.12)*(1-.55*tension);
      const seatCenter=seat?(seat.front+seat.back)/2:0;
      const seatAllowance=seat?Math.min(.010,Math.max(0,
        lerp(2*g.hip,2*g.waist,blend((y-fit.hipY)/(waist-fit.hipY)))/scale-seat.perimeter)/(2*Math.PI))+.003:0;

      for(let k=0;k<=segments;k++){
        const t=k/segments,angle=2*Math.PI*t;
        const x=side*Math.sin(angle),z=Math.cos(angle);
        const legRadius=contourRadius(leg,cx,cz,x,z);
        const bridge=(contourRadius(lower,cx,cz,x,z)+contourRadius(upper,cx,cz,x,z))/2;
        const clothRadius=Math.max(legRadius,lerp(legRadius,bridge,.63));
        const flareRadius=1/Math.hypot(x/cuffX,z/cuffZ);
        let radius=lerp(clothRadius+contact,Math.max(clothRadius+.0045,flareRadius),release);
        const frontFacing=Math.max(0,z);
        const fold=breakAtAnkle*drape*Math.sin(aboveHem*72+z)*(.35+.65*frontFacing);
        radius=Math.max(legRadius+.0035,radius+fold);
        const alongLeg=cx+radius*x;
        const legX=side*Math.max(.001,side*alongLeg);
        const toe=foot?Math.max(0,foot.front-.032-(cz+radius)):0;
        const legZ=cz+radius*z+toe*ankle*frontFacing**2*Math.min(1,surplus*25);
        const pelvisRadius=merge?contourRadius(seat,0,seatCenter,x,z)+seatAllowance:0;
        const flyGap=closure.openWidth*.5*blend((y-waist+.12)/.12)*frontFacing**8;
        const seatX=(t<=.5?pelvisRadius*x:0)+side*flyGap;
        const seatZ=seatCenter+pelvisRadius*z;
        points.push(lerp(legX,seatX,merge),y,lerp(legZ,seatZ,merge));
        uv.push(t,(y-hem)/(waist-hem));
        if(!r||k===segments|| (heights[r-1]>=crotch && k>=segments/2))continue;
        const a=(r-1)*(segments+1)+k,b=a+segments+1;
        if(side===1)faces.push(a,a+1,b,b,a+1,b+1);
        else faces.push(a,b,a+1,b,b+1,a+1);
      }
    });
    const material=trouserSurface(g,side,v=>blend((lerp(hem,waist,v)-crotch+.05)/.05),cloth);
    trousersMesh(model,points,uv,faces,material);
  }
}
