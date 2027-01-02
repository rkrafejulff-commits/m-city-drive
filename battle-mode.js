/* M CITY DRIVE — Battle Royale mode. Runs as an optional mode; driving game remains intact. */
(() => {
  'use strict';
  if (window.__MCITY_BATTLE__) return;
  window.__MCITY_BATTLE__ = true;
  const css = document.createElement('style');
  css.textContent = `
  #mcb-launch{position:fixed;z-index:80;right:14px;top:calc(16px + env(safe-area-inset-top));padding:12px 16px;border:1px solid #ffcc66;border-radius:13px;background:linear-gradient(135deg,#a82016,#ed7b16);color:#fff;font:900 14px system-ui;box-shadow:0 5px 24px #0008;letter-spacing:.4px}
  #mcb-root{position:fixed;inset:0;z-index:1000;display:none;background:#17241a;color:white;font-family:system-ui,Arial;overflow:hidden;touch-action:none}
  #mcb-root.on{display:block}#mcb-view{position:absolute;inset:0;width:100%;height:100%;display:block}
  #mcb-top{position:absolute;top:calc(8px + env(safe-area-inset-top));left:8px;right:8px;display:flex;justify-content:space-between;gap:7px;pointer-events:none}
  .mcb-pill{background:#07120dcc;border:1px solid #ffffff35;border-radius:10px;padding:7px 10px;font-size:12px;font-weight:800;text-shadow:0 1px 2px #000}
  #mcb-hp{height:8px;width:110px;background:#333;border-radius:8px;overflow:hidden;margin-top:4px}#mcb-hp i{display:block;height:100%;width:100%;background:#4be078}
  #mcb-actions{position:absolute;right:16px;bottom:calc(22px + env(safe-area-inset-bottom));display:flex;gap:10px;align-items:end}
  .mcb-btn{width:62px;height:62px;border-radius:50%;border:2px solid #ffffff99;background:#17232dcc;color:white;font-weight:900;font-size:12px;box-shadow:0 3px 10px #0008;touch-action:none}
  #mcb-fire{width:76px;height:76px;background:#b52b1be8;border-color:#ffb2a1;font-size:14px}
  #mcb-left{position:absolute;left:16px;bottom:calc(26px + env(safe-area-inset-bottom));width:132px;height:132px;border-radius:50%;background:#ffffff22;border:2px solid #ffffff55;touch-action:none}
  #mcb-stick{position:absolute;left:42px;top:42px;width:48px;height:48px;border-radius:50%;background:#ffffffa8;border:2px solid white;pointer-events:none}
  #mcb-back{position:absolute;right:12px;top:calc(54px + env(safe-area-inset-top));padding:8px 12px;border:1px solid #fff8;border-radius:9px;background:#07120dcc;color:white;font-weight:800}
  #mcb-message{position:absolute;left:50%;top:30%;transform:translateX(-50%);font-size:clamp(20px,5vw,34px);font-weight:1000;text-align:center;text-shadow:0 3px 10px #000;pointer-events:none;white-space:nowrap}
  #mcb-help{position:absolute;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));transform:translateX(-50%);font-size:10px;color:#fff9;text-align:center;white-space:nowrap;pointer-events:none}
  @media(min-width:760px){#mcb-left{left:35px;bottom:35px}#mcb-actions{right:35px;bottom:35px}.mcb-btn{width:70px;height:70px}}
  `;
  document.head.appendChild(css);
  const launch=document.createElement('button');launch.id='mcb-launch';launch.textContent='⚔ BATTLE ROYALE';
  document.body.appendChild(launch);
  const root=document.createElement('div');root.id='mcb-root';
  root.innerHTML='<canvas id="mcb-view"></canvas><div id="mcb-top"><div class="mcb-pill">❤️ <span id="mcb-health">100</span><div id="mcb-hp"><i></i></div></div><div class="mcb-pill">👥 ALIVE <span id="mcb-alive">13</span></div><div class="mcb-pill">🔫 AMMO <span id="mcb-ammo">30</span></div><div class="mcb-pill">◎ ZONE <span id="mcb-zone">100%</span></div></div><button id="mcb-back">✕ EXIT</button><div id="mcb-left"><div id="mcb-stick"></div></div><div id="mcb-actions"><button class="mcb-btn" id="mcb-reload">RELOAD</button><button class="mcb-btn" id="mcb-jump">JUMP</button><button class="mcb-btn" id="mcb-fire">FIRE</button></div><div id="mcb-message">BATTLE ROYALE</div><div id="mcb-help">LEFT: MOVE · DRAG SCREEN: LOOK · FIRE: SHOOT</div>';
  document.body.appendChild(root);
  const $=id=>document.getElementById(id);
  const canvas=$('mcb-view'),stick=$('mcb-stick'),pad=$('mcb-left');
  let renderer,scene,camera,clock,active=false,raf=0,health=100,ammo=30,reload=0,elapsed=0,zone=100,kills=0,player,gun,zoneRing;
  const keys={},bots=[],effects=[],trees=[],tmp=new (window.THREE?.Vector3||class{})();
  const state={x:0,z:0,y:0,yaw:0,pitch:0,vx:0,vz:0,jump:0,fire:false,moveX:0,moveY:0,lastShot:0};
  function mat(color,rough=.9,metal=0){return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal})}
  function box(parent,w,h,d,m,x,y,z){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);parent.add(o);return o}
  function sphere(parent,r,m,x,y,z){const o=new THREE.Mesh(new THREE.SphereGeometry(r,12,9),m);o.position.set(x,y,z);parent.add(o);return o}
  function buildPerson(color,enemy=false){
    const g=new THREE.Group(),skin=mat(0xc78b62),cloth=mat(color),dark=mat(0x20272c),boot=mat(0x111519),helmet=mat(enemy?0x8b2924:0x354e42);
    box(g,.56,.78,.3,cloth,0,1.05,0);sphere(g,.25,skin,0,1.62,0);sphere(g,.28,helmet,0,1.83,0);
    box(g,.18,.65,.2,cloth,-.39,1.05,0);box(g,.18,.65,.2,cloth,.39,1.05,0);
    box(g,.22,.72,.24,dark,-.17,.34,0);box(g,.22,.72,.24,dark,.17,.34,0);
    box(g,.25,.12,.36,boot,-.17,-.04,.04);box(g,.25,.12,.36,boot,.17,-.04,.04);
    if(!enemy){gun=box(g,.12,.12,.72,mat(0x202326,.35,.7),.42,1.05,-.38);box(g,.1,.1,.18,mat(0x111111),.42,.94,-.24)}
    g.userData.enemy=enemy;return g;
  }
  function terrain(){
    const geo=new THREE.PlaneGeometry(420,420,100,100);geo.rotateX(-Math.PI/2);
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);const h=Math.sin(x*.035)*1.7+Math.cos(z*.04)*1.3+Math.sin((x+z)*.018)*2.2;p.setY(i,h)}
    geo.computeVertexNormals();const ground=new THREE.Mesh(geo,mat(0x657a3e));ground.receiveShadow=true;scene.add(ground);
    const road= new THREE.Mesh(new THREE.PlaneGeometry(420,9).rotateX(-Math.PI/2),mat(0x45494b));road.position.y=.03;road.rotation.y=.55;scene.add(road);
    for(let i=0;i<90;i++){const x=(Math.random()-.5)*360,z=(Math.random()-.5)*360;if(Math.hypot(x,z)<22)continue;const h=2+Math.random()*4;
      const t=new THREE.Group();box(t,.45,h,.45,mat(0x59412b),0,h/2,0);const crown=sphere(t,1.5+Math.random(),mat([0x345b2b,0x426a31,0x607b3c][i%3]),0,h+.7,0);crown.scale.y=1.15; t.position.set(x,Math.sin(x*.035)*1.7+Math.cos(z*.04)*1.3,z);scene.add(t);trees.push(t)}
    for(let i=0;i<22;i++){const x=(Math.random()-.5)*220,z=(Math.random()-.5)*220;const h=1.5+Math.random()*2.4;const b=box(scene,5,h,5,mat(0x8b8069),x,h/2,z);b.rotation.y=Math.random()*3}
    zoneRing=new THREE.Mesh(new THREE.RingGeometry(87,89,96),new THREE.MeshBasicMaterial({color:0x4bdfff,side:THREE.DoubleSide,transparent:true,opacity:.9}));zoneRing.rotation.x=-Math.PI/2;zoneRing.position.y=1;scene.add(zoneRing);
  }
  function spawnBot(i){const g=buildPerson([0x9c4534,0x3f536e,0x77704c,0x6e3b69][i%4],true);const a=Math.random()*Math.PI*2,r=28+Math.random()*85;g.position.set(Math.cos(a)*r,0,Math.sin(a)*r);scene.add(g);bots.push({g,hp:100,angle:a,cd:Math.random()*2,speed:1.2+Math.random()*1.2,alive:true})}
  function start(){
    if(!window.THREE){alert('3D engine not ready. Please reload the game.');return}
    root.classList.add('on');launch.style.display='none';active=true;health=100;ammo=30;reload=0;elapsed=0;zone=100;kills=0;
    scene=new THREE.Scene();scene.background=new THREE.Color(0x91b9d0);scene.fog=new THREE.Fog(0x91b9d0,95,260);
    camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.1,450);
    renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.4));renderer.setSize(innerWidth,innerHeight,false);renderer.shadowMap.enabled=false;
    scene.add(new THREE.HemisphereLight(0xd9edff,0x485333,2));const sun=new THREE.DirectionalLight(0xffedc5,2.2);sun.position.set(-35,65,30);scene.add(sun);
    terrain();player=buildPerson(0x345b48,false);scene.add(player);state.x=0;state.z=0;state.yaw=0;state.pitch=0;state.vx=state.vz=0;state.jump=0;bots.length=0;effects.length=0;
    for(let i=0;i<12;i++)spawnBot(i);
    $('mcb-message').textContent='SURVIVE!';setTimeout(()=>{if(active)$('mcb-message').textContent=''},1600);
    clock=new THREE.Clock();loop();
  }
  function shoot(){
    if(!active||reload>0||ammo<=0)return;
    const now=performance.now();if(now-state.lastShot<180)return;state.lastShot=now;ammo--; $('mcb-ammo').textContent=ammo;
    const dir=new THREE.Vector3(Math.sin(state.yaw),Math.sin(state.pitch),-Math.cos(state.yaw)).normalize();
    const origin=new THREE.Vector3(state.x,state.y+1.35,state.z);let hit=null,best=999;
    for(const b of bots){if(!b.alive)continue;const target=b.g.position.clone().add(new THREE.Vector3(0,1.1,0));const v=target.clone().sub(origin),d=v.length(),dot=v.normalize().dot(dir);if(dot>.982&&d<best){best=d;hit=b}}
    const flash=sphere(scene,.16,mat(0xffb52b,.3),origin.x+dir.x*.8,origin.y+dir.y*.8,origin.z+dir.z*.8);effects.push({o:flash,t:.08});
    if(hit){hit.hp-=34;const puff=sphere(scene,.22,mat(0xff6b3c),hit.g.position.x,hit.g.position.y+1,hit.g.position.z);effects.push({o:puff,t:.2});if(hit.hp<=0){hit.alive=false;scene.remove(hit.g);kills++;$('mcb-alive').textContent=Math.max(1,bots.filter(x=>x.alive).length+1);$('mcb-message').textContent='ELIMINATED +1';setTimeout(()=>{if(active)$('mcb-message').textContent=''},700)}}
    if(ammo===0)reload=1.7;
  }
  function update(dt){
    elapsed+=dt;zone=Math.max(18,100-elapsed*.65);$('mcb-zone').textContent=Math.round(zone)+'%';
    const radius=87*zone/100;zoneRing.scale.setScalar(zone/100);
    const mx=state.moveX+(keys.KeyD?1:0)-(keys.KeyA?1:0),my=state.moveY+(keys.KeyS?1:0)-(keys.KeyW?1:0);
    const forward=new THREE.Vector3(-Math.sin(state.yaw),0,-Math.cos(state.yaw)),right=new THREE.Vector3(Math.cos(state.yaw),0,-Math.sin(state.yaw));
    const vel=forward.multiplyScalar(-my).add(right.multiplyScalar(mx));if(vel.length()>1)vel.normalize();
    state.vx+=(vel.x*8-state.vx)*Math.min(1,dt*8);state.vz+=(vel.z*8-state.vz)*Math.min(1,dt*8);
    state.x+=state.vx*dt;state.z+=state.vz*dt;
    if(state.jump>0){state.jump-=dt;state.y=Math.sin((.45-state.jump)/.45*Math.PI)*1.3}else state.y=0;
    player.position.set(state.x,state.y,state.z);player.rotation.y=state.yaw;
    const eye=new THREE.Vector3(state.x,state.y+2.15,state.z);camera.position.copy(eye);camera.rotation.order='YXZ';camera.rotation.y=state.yaw;camera.rotation.x=state.pitch;
    if(Math.hypot(state.x,state.z)>radius){health-=dt*3.5;$('mcb-message').textContent='⚠ OUTSIDE SAFE ZONE'}else if($('mcb-message').textContent.startsWith('⚠'))$('mcb-message').textContent='';
    if(reload>0){reload-=dt;if(reload<=0){ammo=30;$('mcb-ammo').textContent=ammo}}
    for(const b of bots){if(!b.alive)continue;const dx=state.x-b.g.position.x,dz=state.z-b.g.position.z,d=Math.hypot(dx,dz);b.angle=Math.atan2(dx,dz);b.g.rotation.y=b.angle;
      if(d>8){b.g.position.x+=dx/d*b.speed*dt;b.g.position.z+=dz/d*b.speed*dt}
      b.cd-=dt;if(d<34&&b.cd<=0){b.cd=1.2+Math.random()*1.8;if(Math.random()<.38)health-=5}
    }
    for(let i=effects.length-1;i>=0;i--){effects[i].t-=dt;if(effects[i].t<=0){scene.remove(effects[i].o);effects.splice(i,1)}}
    health=Math.max(0,health);$('mcb-health').textContent=Math.ceil(health);$('mcb-hp i').style.width=health+'%';
    if(health<=0){$('mcb-message').textContent='💀 YOU WERE ELIMINATED';active=false;setTimeout(()=>{$('mcb-message').textContent='MATCH OVER · KILLS '+kills+' · TAP EXIT'},400)}
    if(bots.filter(b=>b.alive).length===0){$('mcb-message').textContent='🏆 BOOYAH! YOU WIN';active=false}
  }
  function loop(){if(!active)return;raf=requestAnimationFrame(loop);const dt=Math.min(.05,clock.getDelta());update(dt);renderer.render(scene,camera)}
  function stop(){active=false;cancelAnimationFrame(raf);root.classList.remove('on');launch.style.display='';if(renderer){renderer.dispose();renderer=null}scene=null}
  launch.addEventListener('click',start);$('mcb-back').addEventListener('click',stop);
  $('mcb-fire').addEventListener('pointerdown',e=>{e.preventDefault();shoot()});
  $('mcb-reload').addEventListener('click',()=>{if(ammo<30&&reload<=0)reload=1.5});
  $('mcb-jump').addEventListener('pointerdown',()=>{if(state.jump<=0)state.jump=.45});
  pad.addEventListener('pointerdown',e=>{pad.setPointerCapture(e.pointerId);moveStick(e)});
  pad.addEventListener('pointermove',e=>{if(pad.hasPointerCapture(e.pointerId))moveStick(e)});
  function moveStick(e){const r=pad.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.max(1,Math.hypot(dx,dy)),scale=Math.min(1,48/len);state.moveX=dx/48*scale;state.moveY=dy/48*scale;stick.style.transform='translate('+dx*scale+'px,'+dy*scale+'px)'}
  function resetStick(){state.moveX=state.moveY=0;stick.style.transform=''}
  pad.addEventListener('pointerup',resetStick);pad.addEventListener('pointercancel',resetStick);
  let look=null;canvas.addEventListener('pointerdown',e=>{if(e.clientX<innerWidth*.42&&e.clientY>innerHeight*.55)return;look={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{if(!look)return;const dx=e.clientX-look.x,dy=e.clientY-look.y;state.yaw-=dx*.006;state.pitch=Math.max(-.55,Math.min(.55,state.pitch-dy*.004));look={x:e.clientX,y:e.clientY}});
  canvas.addEventListener('pointerup',()=>look=null);canvas.addEventListener('pointercancel',()=>look=null);
  addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Space'&&active&&state.jump<=0)state.jump=.45;if(e.code==='KeyR'&&ammo<30)reload=1.5;if(e.code==='Escape'&&active)stop()});
  addEventListener('keyup',e=>keys[e.code]=false);
  addEventListener('resize',()=>{if(active&&renderer&&camera){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight,false)}});
})();
