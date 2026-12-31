/* Countryside village in the empty south-east of the map (x 760..1240, z 360..850). */
window.VILLAGE=(()=>{
const inArea=(x,z)=>x>712&&x<1270&&z>340&&z<870;
const R=[[712,500,880,500],[880,500,1000,590],[1000,590,1200,590],[1000,590,1000,800],[880,500,880,380],[880,380,1150,380],[1150,380,1200,590],[1000,800,1180,800]];
const HOLES=[[1000,660,6],[1000,760,7],[1060,800,7],[780,500,6]];
const PAVED=[1,2,4,5,6];
const paved=(x,z)=>PAVED.some(i=>{const [a,b,c,e]=R[i],u=c-a,v=e-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v),0,1);return Math.hypot(x-a-u*t,z-b-v*t)<5});
const near=(x,z)=>{let d=1e9;for(const [a,b,c,e] of R){const u=c-a,v=e-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v),0,1);d=Math.min(d,Math.hypot(x-a-u*t,z-b-v*t))}return d};
const B=[[905,478,9,7,3.2,0,0,0],[945,478,8,6,3,1,1,0],[1040,565,10,7,3.4,2,2,0],[1085,565,8,7,3,0,1,0],[1140,565,9,7,5.6,1,0,0],[975,640,9,7,3.2,1,2,1.571],[1028,660,8,6,3,0,0,-1.571],[975,750,11,8,5.4,2,1,1.571],
   [920,355,14,10,5,3,2,0],[1060,355,9,7,3,1,1,0],[1100,825,16,11,5.5,3,0,3.1416],[1040,825,7,6,3,0,2,3.1416]];
let wet=0,g=null,rock=0,lastGear=1,stuck=0,flash=0,mi=0,pi=0;
const depth=(x,z)=>{if(!inArea(x,z)||wet<.05||paved(x,z))return 0;for(const [hx,hz,r] of HOLES)if(Math.hypot(x-hx,z-hz)<r)return wet;return near(x,z)<5?wet*.45:wet*.3};
const onDirt=(x,z)=>inArea(x,z)&&near(x,z)<5&&!paved(x,z);
const grip=(x,z)=>1-depth(x,z)*.55;
/* drag, sinking and getting stuck; rocking between D and R builds momentum to climb out */
function mud(car,f,gas,dt){if(car!==G.player)return f;const m=depth(car.x,car.z);
  if(Math.sign(car.gear)!==lastGear){lastGear=Math.sign(car.gear);if(m>.7)rock=Math.min(1,rock+.22)}
  rock=Math.max(0,rock-dt*.04);if(!m){stuck=0;return f}
  f-=f*Math.min(1,m*(car.spec&&car.spec.bike?1.4:.8)*dt);
  if(m>.7){const cap=1.2+rock*rock*14;f=clamp(f,-cap,cap);stuck=rock<.6&&gas>0?stuck+dt:Math.max(0,stuck-dt)}else stuck=0;
  return f}
const tex=(base,cols,n,draw,rx,ry)=>{const t=canvasTex(256,256,(c,w,h)=>{c.fillStyle=base;c.fillRect(0,0,w,h);speckle(c,w,h,n,cols);draw&&draw(c)});t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx||1,ry||1);return t};
const put=(geo,mat,x,y,z,p)=>{const m=mesh(geo,mat,x,y,z,p||g);m.castShadow=m.receiveShadow=true;return m};
const box=(w,h,d,mat,x,y,z,p)=>put(new THREE.BoxGeometry(w,h,d),mat,x,y,z,p);
let dirt,puddle,marks,drops,dv,animals=[],people=[];
function build(){g=new THREE.Group();scene.add(g);life();const r=rng(421);
  const grass=std(0x9aa07c,1,0,{map:tex('#566b33',['#455a27','#6c8040','#837f4c','#4d6330'],5000,null,30,28)});
  put(new THREE.PlaneGeometry(520,500).rotateX(-Math.PI/2),grass,988,.02,610).castShadow=false;
  dirt=std(0x9a7d5c,1,0,{map:tex('#b59a78',['#8d7356','#c9b08c','#77624b','#a58b69'],4500,c=>{c.fillStyle='rgba(60,45,30,.28)';c.fillRect(62,0,34,256);c.fillRect(160,0,34,256)},1,8),polygonOffset:true,polygonOffsetFactor:-2});
  for(const [a,b,c,e] of R){const L=Math.hypot(c-a,e-b),m=put(new THREE.PlaneGeometry(9,L+6).rotateX(-Math.PI/2),dirt,(a+c)/2,.05+r()*.01,(b+e)/2);m.rotation.y=Math.atan2(c-a,e-b);m.castShadow=false}
  const asphalt=std(0x3a3d42,.85,0,{polygonOffset:true,polygonOffsetFactor:-4}),edge=std(0x9b968a,.95,0,{polygonOffset:true,polygonOffsetFactor:-3}),white=std(0xe9e6da,.7),dash=[];
  for(const i of PAVED){const [a,b,c,e]=R[i],L=Math.hypot(c-a,e-b),h=Math.atan2(c-a,e-b);for(const [w,m,y] of[[11.4,edge,.065],[9,asphalt,.08]]){const q=put(new THREE.PlaneGeometry(w,L+6).rotateX(-Math.PI/2),m,(a+c)/2,y+i*.001,(b+e)/2);q.rotation.y=h;q.castShadow=false}
    for(let d=6;d<L-6;d+=7)dash.push([a+(c-a)*d/L,.095,b+(e-b)*d/L,h])}
  instanced(new THREE.BoxGeometry(.18,.01,3),white,dash,false);
  const walk=[],drain=[];
  for(const i of PAVED){const [a,b,c,e]=R[i],u=c-a,v=e-b,L=Math.hypot(u,v),h=Math.atan2(u,v);for(let d=1;d<L;d+=2)for(const k of[-1,1])for(const [off,list,y] of[[6.9,walk,.1],[5.95,drain,.075]]){const x=a+u*d/L+v/L*k*off,z=b+v*d/L-u/L*k*off;
    if(!R.some(([p,q,s,t],j)=>{const m=s-p,n=t-q,f=clamp(((x-p)*m+(z-q)*n)/(m*m+n*n),0,1);return j!==i&&Math.hypot(x-p-m*f,z-q-n*f)<6.5}))list.push([x,y,z,h])}}
  instanced(new THREE.BoxGeometry(1.5,.08,2.04),std(0xb8b2a6,.95),walk,false);instanced(new THREE.BoxGeometry(.45,.03,2.04),std(0x2b2a27,.6),drain,false);
  puddle=std(0x4a3d2e,.05,.75,{transparent:true,opacity:0,envMapIntensity:1.6,depthWrite:false});
  for(const [x,z,rad] of HOLES){put(new THREE.CircleGeometry(rad,20).rotateX(-Math.PI/2),std(0x4d3a28,.55,0,{map:dirt.map}),x,.07,z);for(let i=0;i<6;i++){const p=put(new THREE.CircleGeometry(1+r()*2,14).rotateX(-Math.PI/2),puddle,x+(r()-.5)*rad,.09,z+(r()-.5)*rad);p.scale.z=.5+r()*.6}}
  /* buildings */
  const planks=base=>tex(base,['rgba(0,0,0,.25)','rgba(255,255,255,.12)'],1800,c=>{c.fillStyle='rgba(20,12,6,.45)';for(let y=0;y<256;y+=22)c.fillRect(0,y,256,2)},2,1);
  const walls=['#8a6a48','#b9ad97','#6d7a72','#7d3a2e'].map(c=>std(0xffffff,.9,0,{map:planks(c)}));
  const roofs=['#5a5552','#8d4a33','#7b8084'].map(c=>std(0xffffff,.75,.15,{map:tex(c,['rgba(0,0,0,.3)','rgba(255,255,255,.1)'],2500,x=>{x.fillStyle='rgba(0,0,0,.35)';for(let y=0;y<256;y+=20)x.fillRect(0,y,256,3)},2,2),side:THREE.DoubleSide}));
  const trim=std(0xd9d2c2,.8),wood=std(0x6b5138,.95),glass=std(0x39505e,.08,.85,{emissive:0xffc070,emissiveIntensity:0});nightEmissive.push([glass,.9]);
  const house=(x,z,w,d,h,wm,rm,ry)=>{const H=new THREE.Group();H.position.set(x,0,z);H.rotation.y=ry;g.add(H);
    box(w,h,d,walls[wm],0,h/2,0,H);const rise=d*.32,s=new THREE.Shape([new THREE.Vector2(-d/2,0),new THREE.Vector2(d/2,0),new THREE.Vector2(0,rise)]);
    put(new THREE.ExtrudeGeometry(s,{depth:w,bevelEnabled:false}).rotateY(Math.PI/2),walls[wm],-w/2,h,0,H);
    const sl=Math.hypot(d/2,rise)+.6,an=Math.atan2(rise,d/2);for(const k of[-1,1])box(w+1,.14,sl,roofs[rm],0,h+rise/2+.05,k*d/4,H).rotation.x=k*an;
    box(1.2,2.2,.12,wood,0,1.1,d/2+.05,H);box(.8,1.6,.8,roofs[1],w/3,h+rise,0,H);
    for(const wx of[-w/3,w/3])for(const k of[-1,1]){box(1.5,1.3,.08,trim,wx,h*.55,k*(d/2+.02),H);box(1.3,1.1,.1,glass,wx,h*.55,k*(d/2+.04),H)}
    box(w,.2,2.2,wood,0,.1,d/2+1.1,H);box(w,.12,2.4,roofs[rm],0,h*.92,d/2+1.1,H);for(const px of[-w/2+.2,w/2-.2])box(.16,h*.9,.16,trim,px,h*.45,d/2+2.1,H);
    const c=Math.abs(Math.cos(ry))>.5;addBox(x-(c?w:d)/2,z-(c?d:w)/2,x+(c?w:d)/2,z+(c?d:w)/2)};
  B.forEach(a=>house(...a));
  const sign=std(0xffffff,.8,0,{map:canvasTex(256,64,c=>{c.fillStyle='#3b2a1a';c.fillRect(0,0,256,64);c.fillStyle='#f1e6c8';c.font='bold 30px sans-serif';c.textAlign='center';c.fillText('গ্রামের দোকান',128,43)},false)});
  box(5,1.2,.15,sign,945,3.3,483.6);
  /* fences, crops, lamps */
  const posts=[],rails=[],crops=[];
  for(const [x1,z1,x2,z2] of[[1025,610,1180,780],[780,520,975,780],[1030,400,1130,550]]){for(const [a,b,c,e] of[[x1,z1,x2,z1],[x1,z2,x2,z2],[x1,z1,x1,z2],[x2,z1,x2,z2]]){const n=Math.ceil(Math.hypot(c-a,e-b)/4);for(let i=0;i<n;i++){const t=(i+.5)/n,x=a+(c-a)*t,z=b+(e-b)*t;if(near(x,z)<7)continue;posts.push([x,.65,z]);for(const y of[.55,1.05])rails.push([x,y,z,a===c?1.5708:0])}}}
  instanced(new THREE.BoxGeometry(.16,1.3,.16),wood,posts,false);instanced(new THREE.BoxGeometry(4.1,.1,.08),wood,rails,false);
  for(let x=790;x<968;x+=3)for(let z=630;z<772;z+=1.6)crops.push([x+r()*.4,.45,z,r()*3,.7+r()*.6]);
  const leaf=canvasTex(128,128,c=>{for(let i=0;i<520;i++){const a=r()*6.28,d=Math.sqrt(r())*58;c.fillStyle=`hsl(${72+r()*40},${30+r()*25}%,${18+r()*24}%)`;c.beginPath();c.ellipse(64+Math.cos(a)*d,64+Math.sin(a)*d,6,2.6,r()*3,0,7);c.fill()}});
  const lm=std(0xffffff,.95,0,{map:leaf,alphaTest:.45,side:THREE.DoubleSide});
  lm.onBeforeCompile=sh=>{sh.uniforms.uT=wind;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\ntransformed.x+=sin(uT*1.8+instanceMatrix[3].x+instanceMatrix[3].z)*.14*uv.y;\n#endif')};
  instanced(new THREE.PlaneGeometry(.9,.9),lm,crops,false);
  const trunks=[],leaves=[];
  while(trunks.length<150){const x=740+r()*520,z=350+r()*510;if(near(x,z)<16||Math.hypot(x-1165,z-848)<17||(x>770&&x<872&&z<510)||(x>780&&x<975&&z>520&&z<780)||(x>1025&&x<1180&&z>400&&z<780&&r()<.85)||(z<400&&x>880&&x<1100))continue;
    trunks.push([x,2,z]);addBox(x-.3,z-.3,x+.3,z+.3);for(let i=0;i<12;i++)leaves.push([x+(r()-.5)*3.6,3.6+r()*3,z+(r()-.5)*3.6,r()*3.14,.8+r()*.5])}
  instanced(new THREE.CylinderGeometry(.18,.32,4,7),std(0x54402e,1),trunks,true);
  instanced(new THREE.PlaneGeometry(2.8,2.8),lm,leaves,true);
  const bulb=std(0xfff1cf,.4,0,{emissive:0xffd58a,emissiveIntensity:0});nightEmissive.push([bulb,2]);
  for(let x=730;x<1200;x+=45){const z=x<880?507:x<1000?500+(x-880)*.75+9:598;const lx=x===1000?1008:x;box(.18,5,.18,wood,lx,2.5,z);box(.5,.22,.5,bulb,lx,5.05,z)}
  const hill=std(0x6e7350,1,0,{map:grass.map,fog:true});for(const [x,z,s] of[[1420,520,1],[1390,780,.8],[1080,1010,1.1],[860,1000,.7],[1440,300,.9]])put(new THREE.SphereGeometry(150*s,24,10,0,6.3,0,1.571),hill,x,-4,z).scale.y=.45;
  /* animals: smooth stand-ins until real rigged models are added */
  const kinds=[['cow',4,1.5,.55,0x6b4632,1.6],['horse',3,1.35,.45,0x3f2a1c,1.7],['goat',5,.75,.28,0xb9ad99,.85],['chicken',9,.22,.13,0xd8cdb8,.3],['dog',2,.6,.2,0x8a6434,.6],['cat',4,.4,.13,0x55504c,.42]];
  for(const [n,count,len,rad,col,hgt] of kinds)for(let i=0;i<count;i++){const A=new THREE.Group(),m=std(col,.95,0,{map:dirt.map});g.add(A);
    const ball=(sx,sy,sz,x,y,z)=>put(new THREE.SphereGeometry(1,12,9),m,x,y,z,A).scale.set(sx,sy,sz);
    ball(rad,rad*1.05,len*.55,0,hgt*.68,0);ball(rad*.45,rad*.9,rad*.5,0,hgt*.85,len*.48);ball(rad*.45,rad*.42,rad*.75,0,hgt*(n==='cow'?.9:1.05),len*.62);
    const legs=[];for(const lx of[-1,1])for(const lz of n==='chicken'?[0]:[-1,1]){const l=put(new THREE.CylinderGeometry(rad*.17,rad*.11,hgt*.55,7).translate(0,-hgt*.27,0),m,lx*rad*.6,hgt*.55,lz*len*.35,A);legs.push(l)}
    const home=n==='chicken'||n==='dog'||n==='cat'?[960,500]:n==='goat'?[940,590]:[1100,690];A.position.set(home[0]+(r()-.5)*(n==='chicken'?20:90),0,home[1]+(r()-.5)*(n==='chicken'?12:90));
    animals.push({A,legs,h:r()*6.28,t:r()*5,sp:n==='dog'?1.8:.6,walk:true,home:[A.position.x,A.position.z]})}
  [[915,492,955,492],[1030,578,1150,578],[990,610,990,780],[890,390,1100,390]].forEach((p,i)=>new THREE.GLTFLoader().load('cars/kana.glb',k=>{const h=new THREE.Group();h.add(k.scene);g.add(h);k.scene.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
    const mx=new THREE.AnimationMixer(k.scene);mx.clipAction(k.animations[0]).play();people.push({h,mx,p,u:i*.23,rest:0})}));
  /* tyre marks and splashes */
  marks=new THREE.InstancedMesh(new THREE.PlaneGeometry(.32,.9).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x2a1c10,transparent:true,opacity:.6,depthWrite:false}),700);marks.frustumCulled=false;
  const zero=new THREE.Matrix4().makeScale(0,0,0);for(let i=0;i<700;i++)marks.setMatrixAt(i,zero);g.add(marks);
  dv=Array.from({length:160},()=>({l:0,v:[0,0,0]}));const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(480).fill(-99),3));
  drops=new THREE.Points(dg,new THREE.PointsMaterial({color:0x4a3522,size:.22}));drops.frustumCulled=false;g.add(drops)}

const wind={value:0};
const POND=[1165,848,13];
const POI=[[945,478,'S'],[1020,579,'T'],[1115,578,'R'],[975,366,'F'],[1012,700,'W'],[1120,368,'S'],[1134,368,'S'],[1150,815,'B']];
let cars=[],folk=[];
function life(){
  const M=c=>std(c,.85),skin=M(0xa8744f),dark=M(0x1d1d22),cloth=[0x2f6f8f,0xb5432f,0x3d7a46,0xd9a21b,0x6a4c93,0xe8e4da].map(M);
  const geo=new THREE.BoxGeometry(1,1,1),part=(P,m,w,h,d,x,y,z)=>{const q=mesh(geo,m,x,y,z,P);q.scale.set(w,h,d);return q};
  const person=(i,sit)=>{const P=new THREE.Group();g.add(P);const hip=sit?.55:.85;part(P,cloth[i%6],.42,.65,.24,0,hip+.33,0);part(P,skin,.27,.28,.27,0,hip+.82,0);part(P,dark,.29,.1,.29,0,hip+.99,0);
    const limb=(m,x,y,len,z)=>{const L=new THREE.Group();L.position.set(x,y,z||0);P.add(L);part(L,m,.13,len,.14,0,-len/2,0);return L};
    const legs=[-.12,.12].map(x=>limb(dark,x,hip,hip)),arms=[-.29,.29].map(x=>limb(skin,x,hip+.62,.6));if(sit)legs.forEach(l=>l.rotation.x=-1.45);return{P,legs,arms,t:i*1.7}};
  const walk=(a,b,i,cross)=>folk.push({...person(i),a,b,u:(i*.37)%2,cross,kind:'walk'});
  [[[1008,583],[1190,583]],[[1190,597],[1008,597]],[[890,373],[1140,373]],[[1140,387],[890,387]],[[873,490],[873,390]],[[993,600],[993,790]],[[1010,793],[1170,793]],[[730,493],[865,493]]].forEach((p,i)=>{walk(p[0],p[1],i);walk(p[1],p[0],i+9)});
  [[[1060,583],[1060,597]],[[940,373],[940,387]],[[993,660],[1007,660]]].forEach((p,i)=>walk(p[0],p[1],i+3,true));
  [[943,486],[1113,583],[1122,373],[1014,692],[978,370]].forEach(([x,z],i)=>[0,1].forEach(k=>{const n=person(i*2+k);n.P.position.set(x+k*1.1,0,z);n.P.rotation.y=k?-1.57:1.57;folk.push({...n,kind:'talk'})}));
  for(let i=0;i<7;i++){const n=person(i);n.P.position.set(800+i*23,0,650+(i%3)*30);folk.push({...n,kind:'farm'})}
  const sign=(t,x,y,z)=>{const m=std(0xffffff,.8,0,{map:canvasTex(256,64,c=>{c.fillStyle='#14532d';c.fillRect(0,0,256,64);c.fillStyle='#fff';c.font='bold 30px sans-serif';c.textAlign='center';c.fillText(t,128,43)},false)});box(5,1.1,.15,m,x,y,z)};
  const solid=(x,z,w,d,h,c,roof,t)=>{box(w,h,d,M(c),x,h/2,z);box(w+1,.3,d+1.4,M(roof),x,h+.15,z);box(1.4,2.2,.1,dark,x,1.1,z+d/2+.05);for(const k of[-1,1])box(1.6,1.2,.1,M(0x6f93a8),x+k*w*.3,1.9,z+d/2+.05);if(t)sign(t,x,h+.9,z+d/2);addBox(x-w/2,z-d/2,x+w/2,z+d/2)};
  solid(1115,578,10,7,3.6,0xe3b55b,0x7d2e22,'ভাতের হোটেল');solid(1012,700,8,9,4,0x8f9499,0x2f4858,'গাড়ি মেরামত');solid(1150,815,14,12,5,0x8c2f27,0x55585c);solid(1120,368,9,7,3.2,0x5f9e8f,0x6b4a2f,'মুদি দোকান');solid(1134,368,3.6,5,3,0xd98a9a,0x44546a,'ফার্মেসি');
  for(const x of[1017,1023])for(const z of[576.5,581.5])box(.15,2.6,.15,M(0x6b4a2f),x,1.3,z);box(7,.15,6,M(0x777f86),1020,2.65,579);sign('চায়ের দোকান',1020,3.3,582);
  for(const k of[-1,1]){box(3.5,.12,.5,M(0x6b4a2f),1020,.5,579+k*1.6);for(const x of[1019,1021]){const n=person(x+k+3,true);n.P.position.set(x,0,579+k*1.6);n.P.rotation.y=k>0?3.14:0;folk.push({...n,kind:'talk'})}}
  box(12,.4,7,M(0xc62828),975,4.6,366);for(const x of[970,980]){box(.3,4.5,.3,M(0xdddddd),x,2.25,366);box(.8,1.6,.6,M(0xf5f5f5),x+2,.8,366);addBox(x+1.6,365.7,x+2.4,366.3)}sign('ফিলিং স্টেশন',975,5.4,369.5);ZONES.push({type:'gas',x:975,z:372,n:'M City Filling Station'});
  put(new THREE.CircleGeometry(POND[2]+2,32).rotateX(-Math.PI/2),M(0x6f6247),POND[0],.05,POND[1]);put(new THREE.CircleGeometry(POND[2],32).rotateX(-Math.PI/2),std(0x2b6f7a,.05,.7,{envMapIntensity:1.6}),POND[0],.08,POND[1]);addBox(POND[0]-9,POND[1]-9,POND[0]+9,POND[1]+9);
  const loop=[[880,500],[1000,590],[1200,590],[1150,380],[880,380]],wheel=new THREE.CylinderGeometry(.38,.38,.25,10).rotateZ(Math.PI/2),glass=std(0x22323d,.1,.8);
  const lamp=std(0xfff6d0,.4,0,{emissive:0xfff0b0,emissiveIntensity:0});nightEmissive.push([lamp,2]);
  ['car','bus','truck','moto','car','cycle','moto','car'].forEach((type,i)=>{const V=new THREE.Group();g.add(V);const two=type==='moto'||type==='cycle',W=two?.25:2,L={car:4,bus:8,truck:6.5,moto:2,cycle:1.8}[type],m=cloth[(i+1)%6],tail=std(0x550000,.5,0,{emissive:0xff2010,emissiveIntensity:0});
    if(two){part(V,m,.18,.25,L*.7,0,.7,0);const n=person(i,true);V.add(n.P);n.P.position.set(0,.35,-.15)}
    else if(type==='truck'){part(V,m,W,1.8,1.8,0,1.6,2.2);part(V,cloth[3],W+.2,1.5,4.2,0,1.5,-1);part(V,glass,W*.9,.6,.1,0,2,3.11)}
    else{const h=type==='bus'?2.2:.7;part(V,m,W,h,L,0,.55+h/2,0);part(V,glass,W+.03,type==='bus'?.8:.6,L*(type==='bus'?.9:.5),0,type==='bus'?2:1.55,0);if(type==='car')part(V,m,W,.12,L*.45,0,1.9,0)}
    for(const x of two?[0]:[-W/2,W/2])for(const z of[-L*.35,L*.35])mesh(wheel,dark,x,.38,z,V);
    for(const x of two?[0]:[-.65,.65]){part(V,lamp,.25,.18,.08,x,.9,L/2);part(V,tail,.25,.18,.08,x,.9,-L/2)}
    cars.push({V,hw:two?.35:1,hl:L/2,tail,dir:i%2?-1:1,s:i*125,v:type==='cycle'?3:type==='bus'||type==='truck'?6:8,two})})}
const loopPts=[[880,500],[1000,590],[1200,590],[1150,380],[880,380]],seg=loopPts.map((a,i)=>{const b=loopPts[(i+1)%5];return{a,b,L:Math.hypot(b[0]-a[0],b[1]-a[1])}}),total=seg.reduce((n,q)=>n+q.L,0);
function lifeTick(dt,P){
  for(const c of cars){let s=((c.s%total)+total)%total,i=0;while(s>seg[i].L)s-=seg[i++].L;const q=seg[i],h=Math.atan2((q.b[0]-q.a[0])*c.dir,(q.b[1]-q.a[1])*c.dir),off=c.two?3.3:2,p=c.V.position;
    const x=q.a[0]+(q.b[0]-q.a[0])*s/q.L+Math.cos(h)*off,z=q.a[1]+(q.b[1]-q.a[1])*s/q.L-Math.sin(h)*off;
    const ahead=(ox,oz)=>{const dx=ox-p.x,dz=oz-p.z,f=dx*Math.sin(h)+dz*Math.cos(h);return f>0&&f<10&&Math.abs(dx*Math.cos(h)-dz*Math.sin(h))<2.2};
    const stop=c.init&&(ahead(P.x,P.z)||cars.some(o=>o!==c&&ahead(o.V.position.x,o.V.position.z))||folk.some(n=>n.cross&&ahead(n.P.position.x,n.P.position.z)));
    c.tail.emissiveIntensity=stop?2:0;if(!stop)c.s+=c.v*c.dir*dt;const k=c.init?Math.min(1,dt*7):1;c.init=true;p.x+=(x-p.x)*k;p.z+=(z-p.z)*k;c.V.rotation.y=h}
  for(const n of folk){n.t+=dt;let sw=0;
    if(n.kind==='walk'){const [x1,z1]=n.a,[x2,z2]=n.b,L=Math.hypot(x2-x1,z2-z1),k=n.u%2,t=k<1?k:2-k,edge=t<.04||t>.96;
      const wait=n.cross&&edge&&[P,...cars.map(c=>c.V.position)].some(o=>Math.hypot(o.x-(x1+x2)/2,o.z-(z1+z2)/2)<16);
      if(!wait){n.u+=dt*1.3/L;sw=Math.sin(n.t*6)*.5}n.P.position.set(x1+(x2-x1)*t,0,z1+(z2-z1)*t);n.P.rotation.y=Math.atan2(x2-x1,z2-z1)+(k<1?0:Math.PI)}
    else if(n.kind==='farm')n.P.rotation.x=Math.max(0,Math.sin(n.t))*.7;
    else n.arms[1].rotation.x=-Math.max(0,Math.sin(n.t*1.6))*1.1;
    if(n.kind==='walk'){n.legs[0].rotation.x=sw;n.legs[1].rotation.x=-sw;n.arms[0].rotation.x=-sw;n.arms[1].rotation.x=sw}}}
/* shortest way along the village roads */
const DEST=[null,['আমার বাড়ি',786,470],['ফিলিং স্টেশন',975,372],['চায়ের দোকান',1020,585],['গাড়ি মেরামত',1006,700],['ভাতের হোটেল',1115,585]];
let dest=0,path=[];
const snap=(x,z)=>{let best;R.forEach(([a,b,c,e],i)=>{const u=c-a,v=e-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v),0,1),p=[a+u*t,b+v*t],d=Math.hypot(x-p[0],z-p[1]);if(!best||d<best.d)best={d,p,i}});return best};
function route(x,z,tx,tz){const A=snap(x,z),B=snap(tx,tz),N={},key=p=>p.join(),link=(p,q)=>{const d=Math.hypot(p[0]-q[0],p[1]-q[1]);for(const [m,n] of[[p,q],[q,p]])(N[key(m)]=N[key(m)]||[]).push([n,d])};
  R.forEach(([a,b,c,e],i)=>{const on=[[a,b],[c,e]];if(A.i===i)on.push(A.p);if(B.i===i)on.push(B.p);on.sort((p,q)=>Math.hypot(p[0]-a,p[1]-b)-Math.hypot(q[0]-a,q[1]-b));for(let k=1;k<on.length;k++)link(on[k-1],on[k])});
  const open=[[0,A.p,[A.p]]],seen=new Set();while(open.length){open.sort((p,q)=>p[0]-q[0]);const [d,p,way]=open.shift();if(key(p)===key(B.p))return[[x,z],...way,[tx,tz]];if(seen.has(key(p)))continue;seen.add(key(p));for(const [q,l] of N[key(p)]||[])open.push([d+l,q,[...way,q]])}return[]}
const btn=(t,top,fn)=>{const b=document.createElement('button');b.textContent=t;b.style.cssText='position:fixed;left:10px;z-index:8;display:none;top:'+(top+150)+'px';b.addEventListener('pointerdown',fn);document.body.appendChild(b);return b};
const rainB=btn('🌧 বৃষ্টি চালু/বন্ধ',52,()=>{ENV.wx=ENV.wx==='rain'?'clear':'rain';toast(ENV.wx==='rain'?'বৃষ্টি শুরু — রাস্তা কাদা হবে':'বৃষ্টি থামল — কাদা ধীরে শুকাবে')});
const tow=btn('🪝 টো করে তুলুন',96,()=>{const P=G.player,h=HOLES.find(([x,z,r])=>Math.hypot(P.x-x,P.z-z)<r);if(h)P.place(h[0]-h[2]-6,h[1],P.h);stuck=0});
const navB=btn('🧭 পথ দেখাও',140,()=>{dest=(dest+1)%DEST.length;navB.textContent=dest?'🧭 '+DEST[dest][0]:'🧭 পথ দেখাও';path=[]});
let acc2=0,sy=0,svy=0,lastM=0;
const O=new THREE.Object3D();let acc=0;
function tick(dt){const P=G.player,drive=G.state==='drive'&&P;
  wet=clamp(wet+(ENV.rain>.3?dt/25:-dt/120),0,1);
  if(!P)return;const d=Math.hypot(P.x-988,P.z-610);if(!g)build();g.visible=d<700;
  rainB.style.display=tow.style.display=navB.style.display='none';wind.value+=dt*(ENV.wx==='rain'?2.5:1);if(!g.visible)return;
  if(drive&&inArea(P.x,P.z)){rainB.style.display=navB.style.display='';if(stuck>2)tow.style.display=''}
  dirt.color.set(0x9a7d5c).multiplyScalar(1-wet*.45);dirt.roughness=1-wet*.6;puddle.opacity=wet*.85;
  if(ENV.rain>.8&&Math.random()<dt*.06)flash=.25;flash=Math.max(0,flash-dt);renderer.domElement.style.filter=flash>.12?'brightness(1.7)':'';
  const m=depth(P.x,P.z),sp=Math.abs(P.fwd||0),car=P.m.group;
  if(inArea(P.x,P.z)&&CHAR.mode==='car'){car.position.y+=-m*.2;
    const fx=Math.sin(P.h),fz=Math.cos(P.h);acc+=sp*dt+(stuck>0?dt*3:0);
    if(m>.05&&acc>.6){acc=0;for(const s of[-.8,.8]){const x=P.x-fx*1.4+fz*s,z=P.z-fz*1.4-fx*s;O.position.set(x,.11,z);O.rotation.y=P.h;O.updateMatrix();marks.setMatrixAt(mi++%700,O.matrix);
      for(let i=0;i<(sp>2||stuck>0?5:0);i++){const q=dv[pi++%160];q.l=.7;q.x=x;q.y=.3;q.z=z;q.v=[-fx*Math.random()*4+Math.random()-.5,2+Math.random()*3,-fz*Math.random()*4+Math.random()-.5]}}marks.instanceMatrix.needsUpdate=true}}
  const a=drops.geometry.attributes.position;dv.forEach((q,i)=>{if(q.l>0){q.l-=dt;q.v[1]-=12*dt;q.x+=q.v[0]*dt;q.y+=q.v[1]*dt;q.z+=q.v[2]*dt;a.setXYZ(i,q.x,q.y,q.z)}else a.setY(i,-99)});a.needsUpdate=true;
  lifeTick(dt,P);
  /* solid traffic */
  if(CHAR.mode==='car')for(const c of cars){const p=c.V.position,h=c.V.rotation.y,sn=Math.sin(h),cs=Math.cos(h),dx=P.x-p.x,dz=P.z-p.z,f=dx*sn+dz*cs,l=dx*cs-dz*sn,of=c.hl+1.8-Math.abs(f),ol=c.hw+1-Math.abs(l);
    if(of>0&&ol>0){if(of<ol){const k=of*(f<0?-1:1);P.x+=sn*k;P.z+=cs*k}else{const k=ol*(l<0?-1:1);P.x+=cs*k;P.z-=sn*k}P.vx*=.6;P.vz*=.6}}
  /* damped spring: the car dips into holes and settles without shaking */
  if(CHAR.mode==='car'){if(Math.abs(m-lastM)>.15)svy-=.9*Math.min(1,sp/10);lastM=m;const h=Math.min(dt,.03);svy+=(-70*sy-11*svy)*h;sy+=svy*h;car.position.y+=sy;car.rotation.x-=sy*.25}
  if(dest){const d=DEST[dest];acc2+=dt;if(!path.length||acc2>.5){acc2=0;path=route(P.x,P.z,d[1],d[2])}if(Math.hypot(P.x-d[1],P.z-d[2])<9){toast('পৌঁছে গেছেন: '+d[0]);dest=0;path=[];navB.textContent='🧭 পথ দেখাও'}}
  for(const n of animals){const p=n.A.position;n.t-=dt;if(n.t<0){n.t=2+Math.random()*6;n.walk=Math.random()<.6;n.h+=(Math.random()-.5)*2.5}
    const scared=Math.hypot(P.x-p.x,P.z-p.z)<9&&sp>2;if(scared){n.h=Math.atan2(p.x-P.x,p.z-P.z);n.walk=true}else if(Math.hypot(p.x-n.home[0],p.z-n.home[1])>18)n.h=Math.atan2(n.home[0]-p.x,n.home[1]-p.z);
    const v=n.walk?n.sp*(scared?3:1):0;p.x+=Math.sin(n.h)*v*dt;p.z+=Math.cos(n.h)*v*dt;n.A.rotation.y=n.h;n.phase=(n.phase||0)+v*dt*5;n.legs.forEach((l,i)=>l.rotation.x=v?Math.sin(n.phase+(i%3?3.14:0))*.45:0)}
  for(const n of people){if(n.rest>0){n.rest-=dt;continue}const [x1,z1,x2,z2]=n.p,L=Math.hypot(x2-x1,z2-z1),k=n.u%2;n.u+=dt*1.2/L;const t=k<1?k:2-k;
    if((n.u%2<1)!==(k<1))n.rest=4;n.h.position.set(x1+(x2-x1)*t,0,z1+(z2-z1)*t);n.h.rotation.y=Math.atan2(x2-x1,z2-z1)+(k<1?0:Math.PI);n.mx.update(dt)}}
return{route:()=>dest?path:[],R,B,POI,POND,PAVED,tick,mud,grip,onDirt,state:()=>({wet,stuck,rock,built:!!g,people:people.length})}})();
