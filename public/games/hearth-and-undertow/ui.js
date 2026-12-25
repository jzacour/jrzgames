"use strict";{
const $=i=>document.getElementById(i),bd=$('board'),ar=$('arena'),sc=$('scene'),bg=bd.getContext('2d'),ag=ar.getContext('2d'),sg=sc.getContext('2d');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let G=null,mode='title',ctl=['human','ai'],lvl=1,sel=null,legal=[],hov=null,cur=[4,7],showCur=false,warding=false,anim=null,duel=null,dialShown=Math.PI/2,aiT=0,plan=null,T=0,info=[null,null],note='',paused=false,snd=true,spar=false,clash=0,token=0;
/* ---------- Sound ---------- */
let ac;function tone(f,f2,d,type,v,del=0){const o=ac.createOscillator(),a=ac.createGain(),t=ac.currentTime+del;o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f2,t+d);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.0006,t+d);o.connect(a).connect(ac.destination);o.start(t);o.stop(t+d)}
const SFX={shot:[520,240,.1,'triangle',.07],zap:[1500,200,.14,'sawtooth',.045],hit:[190,70,.15,'square',.07],block:[700,900,.08,'triangle',.06],swing:[260,600,.1,'triangle',.08],lob:[180,420,.22,'sine',.1],boom:[120,38,.35,'sawtooth',.1],dash:[280,900,.14,'sine',.08],chip:[900,500,.05,'square',.03],break:[620,110,.25,'square',.05],mote:[620,1240,.25,'sine',.1],die:[340,40,.8,'sawtooth',.1],step:[230,300,.09,'sine',.1],pick:[430,520,.06,'sine',.07],clash:[90,360,.5,'sawtooth',.07],rite:[300,900,.5,'sine',.1]};
function play(n){if(!snd)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();tone(...SFX[n])}catch(e){}}
function fanfare(){if(!snd||!ac)return;[392,494,587,784].forEach((f,i)=>tone(f,f,.5,'triangle',.09,i*.14))}
/* ---------- Saving ---------- */
const pack=()=>G&&!G.win&&mode!=='title'?JSON.parse(JSON.stringify({G,ctl,lvl})):null;
function save(){try{const s=pack();s?localStorage.setItem('hearth-undertow',JSON.stringify(s)):G&&G.win&&localStorage.removeItem('hearth-undertow')}catch(e){}}
function load(){try{return JSON.parse(localStorage.getItem('hearth-undertow'))}catch(e){return null}}
/* ---------- Panels ---------- */
const human=()=>ctl[G.turn]==='human',busy=()=>mode!=='board'||anim;
for(const s of[0,1])$('p'+s).innerHTML=`<div><h2>${COURT[s]}</h2><p class="tot" id="t${s}"></p></div><div class="card"><canvas id="c${s}" width="300" height="300"></canvas><h3 id="n${s}"></h3><div><div class="hp"><i id="h${s}"></i></div><p id="d${s}"></p></div><p class="x" id="a${s}"></p><p class="x" id="q${s}"></p></div><div class="rites"><button id="r${s}ward">Ward<span>Shield one creature for its next duel</span></button><button id="r${s}haste">Haste<span>Move twice this turn</span></button><button id="r${s}dial">Wrench the dial<span>Swing favour halfway round</span></button></div>`;
function panels(){if(!G)return;for(const s of[0,1]){const mine=G.P.filter(p=>p.side===s);let p=info[s];if(!p||!G.P.includes(p))p=info[s]=mine.find(p=>K[p.k].sov)||mine[0];
 $('t'+s).textContent=`${mine.length} creature${mine.length===1?'':'s'}, ${held(G.P,s)} of 3 waystones${G.hold[s]?`, held ${G.hold[s]} of 3 turns`:''}`;
 if(p){const k=K[p.k];$('n'+s).textContent=k.n;$('h'+s).style.width=p.hp/k.hp*100+'%';$('d'+s).textContent=`${Math.ceil(p.hp)} of ${k.hp} health${p.ward?', warded':''}. ${k.fly?'Flies':'Walks'} up to ${k.mv}.`;$('a'+s).textContent=k.wt+'.';$('q'+s).textContent=k.st+'.'}
 for(const r of['ward','haste','dial']){const b=$('r'+s+r);b.disabled=!(mode==='board'&&!anim&&G.turn===s&&human()&&!G.rited&&G.rites[s][r]);b.classList.toggle('on',r==='ward'&&warding&&G.turn===s);if(!G.rites[s][r])b.style.textDecoration='line-through';else b.style.textDecoration=''}}
 msg()}
function msg(){let m='';if(!G)return;const who=COURT[G.turn];if(warding)m='Choose a creature to ward.';
 else if(!human())m=note||`${who} is thinking…`;
 else if(sel){const h=hov&&legal.find(l=>l[0]===hov[0]&&l[1]===hov[1]),q=h&&grid(G.P)[h[1]*9+h[0]];
  if(q){const a=shieldFor(sel,...h,G.ang),b=shieldFor(q,...h,G.ang);m=`Attack ${K[q.k].n}. `+(a>b?`The ground gives you a ${a}-point shield.`:b>a?`The ground gives them a ${b}-point shield.`:'The ground favours nobody.')}
  else m=`${K[sel.k].n}: choose a square${G.extra?' (two moves this turn)':''}.`}
 else if(held(G.P,1-G.turn)===3)m=`${COURT[1-G.turn]} holds all three waystones. ${G.hold[1-G.turn]>=2?'Take one back now or lose.':'Break their hold before it counts three.'}`;
 else m=(note?note+' ':'')+`${who} to move.`+(G.extra?' Two moves this turn.':'')+(G.quiet>=24?` The healthier court wins in ${QUIET-G.quiet} turns unless someone fights.`:'');
 if($('msg').textContent!==m)$('msg').textContent=m}
/* ---------- Board input ---------- */
let B={};
function layout(){const r=devicePixelRatio>2?2:devicePixelRatio||1;for(const c of[bd,ar,sc]){const w=c.clientWidth,h=c.clientHeight;if(w&&(c.width!==Math.round(w*r)||c.height!==Math.round(h*r))){c.width=Math.round(w*r);c.height=Math.round(h*r);if(c===ar)floor=null}}
 const w=bd.clientWidth,h=bd.clientHeight,m=clamp(Math.min(w,h)*.045,14,34);let ch=(h-2*m-4)/9,cw=(w-2*m-4)/9;cw=Math.min(cw,ch*1.5);ch=Math.min(ch,cw*1.25);B={r,w,h,m,cw,ch,x:(w-cw*9)/2,y:(h-ch*9)/2}}
const at=e=>{const q=bd.getBoundingClientRect(),c=Math.floor((e.clientX-q.left-B.x)/B.cw),r=Math.floor((e.clientY-q.top-B.y)/B.ch);return c>=0&&r>=0&&c<9&&r<9?[c,r]:null};
function setHov(a){hov=a;if(a&&G){const p=grid(G.P)[a[1]*9+a[0]];if(p&&info[p.side]!==p){info[p.side]=p;panels()}else msg()}}
bd.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){showCur=false;setHov(at(e))}});bd.addEventListener('pointerleave',()=>{hov=null;msg()});
bd.addEventListener('pointerdown',e=>{showCur=false;const a=at(e);setHov(a);click(a)});
function click(a){if(!G||busy()||!human())return;if(!a){sel=null;legal=[];warding=false;panels();return}const g=grid(G.P),p=g[a[1]*9+a[0]];note='';
 if(warding){warding=false;if(p&&p.side===G.turn){p.ward=30;G.rites[G.turn].ward=0;G.rited=1;note=`${K[p.k].n} is warded.`;play('rite');save()}panels();return}
 if(sel&&legal.some(l=>l[0]===a[0]&&l[1]===a[1])){go(sel,a[0],a[1]);return}
 if(p&&p.side===G.turn&&p!==sel){sel=p;legal=moves(p,g);play('pick');if(!legal.length)note=`${K[p.k].n} is boxed in.`}else{sel=null;legal=[]}panels()}
function rite(n){const s=G.turn;if(G.rited||!G.rites[s][n])return;if(n==='ward'&&human()){warding=!warding;sel=null;legal=[];panels();return}
 G.rites[s][n]=0;G.rited=1;play('rite');if(n==='haste'){G.extra=1;note=`${COURT[s]} calls for haste.`}if(n==='dial'){G.ang+=Math.PI;note=`${COURT[s]} wrenches the dial round.`}panels();save()}
for(const s of[0,1])for(const r of['ward','haste','dial'])$('r'+s+r).onclick=()=>{if(!busy()&&human()&&G.turn===s)rite(r)};
function go(p,c,r){anim={p,c,r,x:p.c,y:p.r,t:0,d:calm?.01:.2+.06*Math.hypot(c-p.c,r-p.r)};sel=null;legal=[];panels()}
function land(){const{p,c,r}=anim;anim=null;const q=grid(G.P)[r*9+c];
 if(q){p.oc=p.c;p.or=p.r;clash={p,q,c,r,t:0};mode='clash';play('clash');panels();return}
 p.c=c;p.r=r;play('step');after()}
function after(){const s=G.turn;endMove(G);if(G.turn!==s)note=human()&&ctl[1-G.turn]==='ai'?note:'';sel=null;legal=[];warding=false;plan=null;aiT=0;if(G.win){finish();return}
 if(!G.P.some(p=>p.side===G.turn&&moves(p,grid(G.P)).length)){G.extra=0;endMove(G);if(G.win){finish();return}}mode='board';save();panels()}
function finish(){mode='over';save();panels();const w=G.win;$('oT').textContent=w.side<0?'Both courts fall':`${COURT[w.side]} wins`;$('oP').textContent=w.side<0&&w.why==='sov'?'The two sovereigns felled each other in the same breath.':w.why==='quiet'?(w.side<0?'':'')+`${QUIET} turns passed without a duel, so the healthier court takes the day.`:w.why==='stones'?`${COURT[w.side]} held all three waystones for three turns, and the dial stopped turning.`:`The sovereign of ${COURT[1-w.side]} has fallen.`;$('over').hidden=false;$('oB').focus();fanfare()}
/* ---------- Duel flow ---------- */
let floor=null;const held_={},ptr={};let mouse={on:false,x:0,y:0,l:0,r:0},touch=false;
function startDuel(a,b,af){const w=innerWidth,h=innerHeight-66,s=900/Math.min(w,h);duel=newDuel(a,b,af,Math.min(w,h*2.4)*s,Math.min(h,w*1.9)*s);duel.wait=1.6;mode='duel';paused=false;ar.hidden=false;$('pause').hidden=false;$('pause').textContent='Pause';floor=null;mouse.on=false;mouse.l=mouse.r=0;for(const k in held_)held_[k]=0;for(const k in ptr)delete ptr[k];layout();document.activeElement?.blur()}
function endDuel(){const[f,e]=duel.f;ar.hidden=true;$('pause').hidden=true;
 if(spar){duel=null;spar=false;G=null;showTitle();return}
 const{p,q,c,r}=clash;const res=new Map([[f.p,f],[e.p,e]]);for(const x of[p,q]){x.hp=Math.max(0,res.get(x).hp);x.ward=0}
 const pa=p.hp>0,qa=q.hp>0;G.P=G.P.filter(x=>x.hp>0);if(pa){p.c=c;p.r=r}G.quiet=0;note=pa?`${K[p.k].n} takes the square.`:qa?`${K[q.k].n} holds its ground.`:'Both fighters fall.';duel=null;clash=0;mode='board';after()}
const one=()=>ctl.filter(c=>c==='human').length===1;
const KM={p1:{l:['KeyA'],r:['KeyD'],u:['KeyW'],d:['KeyS'],f:['Space','KeyF'],s:['KeyE','ShiftLeft']},p2:{l:['ArrowLeft'],r:['ArrowRight'],u:['ArrowUp'],d:['ArrowDown'],f:['Enter','NumpadEnter','Numpad0'],s:['Slash','ShiftRight','NumpadDecimal']}};
const dn=(m,a)=>m.some(m=>m[a].some(k=>held_[k]));
function pads(){const w=ar.clientWidth,h=ar.clientHeight,u=clamp(Math.min(w,h)*.13,44,84),o=[];if(one()){const i=ctl.indexOf('human');o.push({i,s:[u*1.5,h-u*1.5],a:[w-u*1.15,h-u*1.2],b:[w-u*2.75,h-u*.9],u})}else{const v=Math.min(u,w/9);o.push({i:0,s:[v*1.3,h-v*1.3],a:[v*3.4,h-v*.95],b:[v*3.2,h-v*2.6],u:v},{i:1,s:[w-v*1.3,h-v*1.3],a:[w-v*3.4,h-v*.95],b:[w-v*3.2,h-v*2.6],u:v})}return o}
function input(i){const m=one()?[KM.p1,KM.p2]:[i?KM.p2:KM.p1],o={x:dn(m,'r')-dn(m,'l'),y:dn(m,'d')-dn(m,'u'),fire:dn(m,'f'),spec:dn(m,'s')};
 for(const id in ptr){const p=ptr[id];if(p.i!==i)continue;if(p.k==='s'){const u=p.u;o.x=clamp((p.x-p.ox)/u,-1,1);o.y=clamp((p.y-p.oy)/u,-1,1)}else if(p.k==='a')o.fire=true;else o.spec=true}
 if(one()&&mouse.on){const f=duel.f[i],v=view();o.aim=Math.atan2((mouse.y-v.y)/v.s-f.y,(mouse.x-v.x)/v.s-f.x);if(mouse.l)o.fire=true;if(mouse.r)o.spec=true}return o}
function view(){const w=ar.clientWidth,h=ar.clientHeight,top=66,s=Math.min(w/duel.W,(h-top)/duel.H);return{s,x:(w-duel.W*s)/2,y:top+(h-top-duel.H*s)/2}}
ar.addEventListener('contextmenu',e=>e.preventDefault());
ar.addEventListener('pointerdown',e=>{e.preventDefault();if(e.pointerType==='mouse'){mouse.on=one();mouse.x=e.clientX;mouse.y=e.clientY;e.button===2?mouse.r=1:mouse.l=1;return}touch=true;mouse.on=false;const x=e.clientX,y=e.clientY;let best=null,bd=1e9;for(const p of pads())for(const k of['s','a','b']){const D=Math.hypot(x-p[k][0],y-p[k][1])/(k==='s'?1.8:1);if(D<bd){bd=D;best=[p,k]}}const[p,k]=best;ptr[e.pointerId]={i:p.i,k,x,y,ox:k==='s'&&bd<p.u?p.s[0]:x,oy:k==='s'&&bd<p.u?p.s[1]:y,u:p.u*.8}});
addEventListener('pointermove',e=>{if(mode!=='duel')return;if(e.pointerType==='mouse'){if(Math.abs(e.movementX)+Math.abs(e.movementY)>1)mouse.on=one();mouse.x=e.clientX;mouse.y=e.clientY}const p=ptr[e.pointerId];if(p){p.x=e.clientX;p.y=e.clientY}});
for(const t of['pointerup','pointercancel'])addEventListener(t,e=>{delete ptr[e.pointerId];if(e.pointerType==='mouse')e.button===2?mouse.r=0:mouse.l=0});
addEventListener('blur',()=>{for(const k in held_)held_[k]=0;for(const k in ptr)delete ptr[k];mouse.l=mouse.r=0;if(mode==='duel'&&!paused)togglePause()});
function togglePause(){paused=!paused;$('pause').textContent=paused?'Resume':'Pause'}
$('pause').onclick=e=>{togglePause();e.target.blur()};
addEventListener('keydown',e=>{if(!$('help').hidden){if(e.code==='Escape')$('hX').click();return}
 if(mode==='duel'){if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)togglePause();return}if(e.ctrlKey||e.metaKey)return;held_[e.code]=1;const i=e.code;if(i.startsWith('Arrow')||/^(Key[WASDEF]|Space|Enter|Slash)$/.test(i)){if(i.startsWith('Arrow')||/Key[WASD]/.test(i)||i==='Space')mouse.on=mouse.on&&i!=='Space';e.preventDefault()}return}
 if(document.activeElement===bd&&mode==='board'){const v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.code];if(v){e.preventDefault();showCur=true;cur=[clamp(cur[0]+v[0],0,8),clamp(cur[1]+v[1],0,8)];setHov(cur)}else if(e.code==='Enter'||e.code==='Space'){e.preventDefault();showCur=true;click(cur)}else if(e.code==='Escape')click(null)}});
addEventListener('keyup',e=>{held_[e.code]=0});
/* ---------- Draw board ---------- */
function stone(g,x,y,h,o){g.save();g.translate(x,y);g.scale(h/100,h/100);g.lineJoin='round';ov(g,'#0004',4,42,46,14,0,0);sh(g,o===0?'#ff9a5c':o===1?'#7fe0d8':'#d8c4cf','M-34 40L-28-34C-22-56 14-60 24-40L34 38C20 48-22 48-34 40Z',6);sh(g,'#00000026','M6-52C20-52 24-44 24-40L34 38C26 44 16 46 8 46Z',0);ln(g,o==null?'#ffffff90':'#fff6d8','M-4-34V24M-16-14H8M-14 8H8',6,0);g.restore()}
function drawBoard(dt){const g=bg,{cw,ch,x:X,y:Y,m}=B;if(!cw)return;g.setTransform(B.r,0,0,B.r,0,0);g.clearRect(0,0,B.w,B.h);if(!G)return;
 let da=G.ang-dialShown;dialShown+=Math.abs(da)<.002||calm?da:da*Math.min(1,dt*5);
 const W=cw*9,H=ch*9;g.fillStyle='#1c0a1a';g.beginPath();g.roundRect(X-m,Y-m,W+2*m,H+2*m,m*.8);g.fill();g.lineWidth=2;g.strokeStyle='#e0b068';g.stroke();g.beginPath();g.roundRect(X-4,Y-4,W+8,H+8,4);g.stroke();
 for(let i=0;i<24;i++){const p=rim(i*STEP);ov(g,'#e0b06890',p[0],p[1],2,2,0,0)}
 const gr=grid(G.P);
 for(let r=0;r<9;r++)for(let c=0;c<9;c++){const a=aff(c,r,dialShown),x=X+c*cw,y=Y+r*ch,b=(c+r)%2;g.fillStyle=rgb(mix(tint(a),[0,0,0],b?.2:.06));g.fillRect(x,y,cw+.5,ch+.5);
  g.strokeStyle=b?'#ffffff12':'#ffffff1e';g.lineWidth=1.5;g.beginPath();const u=Math.min(cw,ch)*.13;g.moveTo(x+u,y+u*2.4);g.quadraticCurveTo(x+u,y+u,x+u*2.4,y+u);g.moveTo(x+cw-u,y+ch-u*2.4);g.quadraticCurveTo(x+cw-u,y+ch-u,x+cw-u*2.4,y+ch-u);g.stroke();
  if(isStone(c,r)){const q=gr[r*9+c];g.strokeStyle='#ffc94d';g.lineWidth=3;g.strokeRect(x+3,y+3,cw-6,ch-6);stone(g,x+cw*(q?.17:.5),y+ch*(q?.3:.5),ch*(q?.42:.72),q?q.side:null)}}
 const f=rim(dialShown),n=rim(dialShown+Math.PI);flame(g,f[0],f[1],m*.72);moon(g,n[0],n[1],m*.62);
 if(sel){g.lineWidth=4;g.strokeStyle='#ffc94d';g.strokeRect(X+sel.c*cw+2,Y+sel.r*ch+2,cw-4,ch-4);for(const[c,r]of legal){const q=gr[r*9+c],x=X+(c+.5)*cw,y=Y+(r+.5)*ch;if(q){g.strokeStyle='#fff';g.lineWidth=4;g.setLineDash([ch*.16,ch*.1]);g.lineDashOffset=-T*14;g.strokeRect(x-cw/2+4,y-ch/2+4,cw-8,ch-8);g.setLineDash([])}else ov(g,'#fff0d6',x,y,ch*.11,ch*.11,0,3)}}
 const hs=showCur?cur:hov;if(hs){g.strokeStyle='#fff';g.lineWidth=showCur?4:2;g.strokeRect(X+hs[0]*cw+2,Y+hs[1]*ch+2,cw-4,ch-4)}
 const list=[...G.P].sort((a,b)=>(anim&&anim.p===a)-(anim&&anim.p===b)||a.r-b.r),S=Math.min(ch,cw*.98);
 for(const p of list){let c=p.c,r=p.r,lift=0,walk=0;if(anim&&anim.p===p){const q=Math.min(1,anim.t/anim.d),e=q*q*(3-2*q);c+=(anim.c-c)*e;r+=(anim.r-r)*e;lift=Math.sin(q*Math.PI)*S*(K[p.k].fly?.5:.14);walk=Math.sin(T*22)}if(clash&&clash.p===p){const q=Math.min(1,clash.t*3);c=clash.c-(p.side?-1:1)*.34;r=clash.r;walk=Math.sin(T*22)*(1-q)}
  let x=X+(c+.5)*cw,y=Y+(r+.5)*ch;if(clash&&clash.q===p)x+=(p.side?1:-1)*cw*.34;
  ov(g,p.side?'#083b42':'#6e1c14',x,y+S*.37,S*.36,S*.12,0,0);ov(g,p.side?'#d5fff6':'#ffe9c9',x,y+S*.34,S*.36,S*.12,0,2.5);
  const s=S*.0039*(K[p.k].sov?1.08:1),bob=calm?0:Math.sin(T*2+p.id*1.7)*S*.012;creature(g,p.k,x,y-S*.06-lift+bob-(K[p.k].sov?S*-.02:0),s,calm?0:T+p.id,{flip:p.side===1,walk});
  if(p.ward){g.strokeStyle='#ffe066';g.lineWidth=2.5;g.beginPath();g.ellipse(x,y-S*.04,S*.42,S*.44,0,0,TAU);g.stroke()}
  if(p.hp<K[p.k].hp-.5){const w=S*.6;g.fillStyle=INK;g.fillRect(x-w/2-2,y+S*.4,w+4,S*.075+3);g.fillStyle=p.hp/K[p.k].hp<.35?'#ffc94d':'#fff0d6';g.fillRect(x-w/2,y+S*.4+1.5,w*p.hp/K[p.k].hp,S*.075)}}
 if(clash){const q=clash.t,x=X+(clash.c+.5)*cw,y=Y+(clash.r+.5)*ch;g.strokeStyle='#fff';for(let i=0;i<10;i++){const a=i/10*TAU+q*2,u=ch*(.55+((q*2+i*.37)%1)*.7);g.lineWidth=5;g.beginPath();g.moveTo(x+Math.cos(a)*u,y+Math.sin(a)*u);g.lineTo(x+Math.cos(a)*(u+ch*.25),y+Math.sin(a)*(u+ch*.25));g.stroke()}
  if(q>.65){const z=(q-.65)/.4;g.fillStyle=INK;g.beginPath();g.rect(0,0,B.w,B.h);g.arc(x,y,Math.max(0,Math.hypot(B.w,B.h)*(1-z)),0,TAU,true);g.fill()}}}
function rim(a){const{cw,ch,x,y,m}=B,w=cw*4.5+m/2,h=ch*4.5+m/2,c=Math.cos(a),s=Math.sin(a),q=Math.max(Math.abs(c),Math.abs(s));return[x+cw*4.5+c/q*w,y+ch*4.5+s/q*h]}
/* ---------- Draw duel ---------- */
function makeFloor(){const c=document.createElement('canvas');c.width=ar.width;c.height=ar.height;const g=c.getContext('2d'),v=view();g.scale(B.r,B.r);const base=tint(duel.af),w=ar.clientWidth,h=ar.clientHeight;g.fillStyle=rgb(mix(base,[20,6,20],.62));g.fillRect(0,0,w,h);g.translate(v.x,v.y);g.scale(v.s,v.s);const{W,H}=duel;g.beginPath();g.roundRect(6,6,W-12,H-12,36);g.clip();
 const q=g.createRadialGradient(W/2,H/2,60,W/2,H/2,W*.62);q.addColorStop(0,rgb(mix(base,[255,230,190],.2)));q.addColorStop(1,rgb(mix(base,[20,6,20],.3)));g.fillStyle=q;g.fillRect(0,0,W,H);
 g.strokeStyle='#ffffff1a';g.lineWidth=3;for(let i=1;i<9;i++){g.beginPath();g.arc(W/2,H/2,i*105,0,TAU);g.stroke();const n=8+i*4;for(let j=0;j<n;j++){const a=(j+i%2/2)/n*TAU;g.beginPath();g.moveTo(W/2+Math.cos(a)*i*105,H/2+Math.sin(a)*i*105);g.lineTo(W/2+Math.cos(a)*(i+1)*105,H/2+Math.sin(a)*(i+1)*105);g.stroke()}}
 g.globalAlpha=.3;if(duel.af>=0)flame(g,W/2,H/2+6,84);else moon(g,W/2,H/2,84);g.globalAlpha=1;
 for(let i=0;i<46;i++){const x=Math.random()*W,y=Math.random()*H,r=3+Math.random()*9;ov(g,i%2?'#00000022':'#ffffff18',x,y,r,r*.6,0,0)}
 g.strokeStyle='#e0b068';g.lineWidth=10;g.beginPath();g.roundRect(6,6,W-12,H-12,36);g.stroke();return c}
const CC=['#ff8a3d','#6fe3da','#e8d4ff'],CL=['#fff0b0','#eafffb','#fff'];
function drawDuel(){const b=duel,g=ag,w=ar.clientWidth,h=ar.clientHeight,v=view();if(!floor)floor=makeFloor();g.setTransform(1,0,0,1,0,0);g.drawImage(floor,0,0);const k=calm?0:(b.shake||0)*9;g.setTransform(B.r*v.s,0,0,B.r*v.s,B.r*(v.x+(Math.random()-.5)*k),B.r*(v.y+(Math.random()-.5)*k));g.lineJoin=g.lineCap='round';
 for(const z of b.Z){const a=Math.min(1,z.l*2)*(z.arm>0?.35:.75);g.globalAlpha=a;const sw=Math.sin(T*8+z.x)*4;ov(g,z.fire?(z.i?'#ffe066':'#ff6a2b'):z.pull?'#2a9aa8':'#3b2470',z.x,z.y,z.r+sw,(z.r+sw)*.86,0,4);if(z.pull)for(let i=0;i<3;i++){g.strokeStyle='#d5fff6';g.lineWidth=6;g.beginPath();g.arc(z.x,z.y,z.r*(.3+i*.28),T*6+i*2,T*6+i*2+3.6);g.stroke()}else ov(g,z.fire?'#fff0b0':'#6a4fb0',z.x,z.y,z.r*.5,z.r*.4,0,0);g.globalAlpha=1}
 for(const v of b.V){g.lineWidth=20;g.strokeStyle=CC[v.i];g.beginPath();g.arc(v.x,v.y,v.r,0,TAU);g.stroke();g.lineWidth=6;g.strokeStyle=CL[v.i];g.stroke()}
 if(b.mote){const m=b.mote,u=1+Math.sin(T*6)*.15;ov(g,'#ffc94d55',m.x,m.y,34*u,34*u,0,0);ov(g,'#ffc94d',m.x,m.y,17,17,0,4);ov(g,'#fff8e0',m.x-5,m.y-5,5,5,0,0)}
 for(const s of b.S)if(s.lob){g.setLineDash([14,12]);g.strokeStyle='#fff';g.lineWidth=5;g.beginPath();g.arc(s.x1,s.y1,s.rad,0,TAU);g.stroke();g.setLineDash([]);ov(g,'#0006',s.x,s.y,18,9,0,0)}
 const it=[...b.X.filter(c=>c.hp>0).map(c=>({y:c.y+c.r*.5,c})),...b.f.map(f=>({y:f.y+f.r*.6,f}))].sort((a,b)=>a.y-b.y);
 for(const{c,f}of it){if(c){const r=c.r,s=c.hit>0?3:0;ov(g,'#0005',c.x+6,c.y+r*.7,r*1.05,r*.4,0,0);g.save();g.translate(c.x+(Math.random()-.5)*s,c.y+r*.5);g.scale(r/40,r/40);sh(g,'#b9a3dc','M-40 4L-30-40L-12-26L0-74L18-34L32-50L40 2L22 16H-24Z',5);sh(g,'#e9defa','M0-74L-12-26L-4 14L6-20Z',0);sh(g,'#8b74b8','M18-34L32-50L40 2L22 16Z',0);if(c.hp<3)ln(g,INK,'M-18 8L-8-12L-20-24',4,0);if(c.hp<2)ln(g,INK,'M16 10L22-10L10-26',4,0);g.restore();continue}
  if(f.hp<=0)continue;ov(g,'#0006',f.x,f.y+f.r*1.0,f.r*1.1,f.r*.38,0,0);
  if(one()&&ctl[f.i]==='human'||!one()){g.strokeStyle=CL[f.i];g.lineWidth=4;g.beginPath();g.ellipse(f.x,f.y+f.r,f.r*1.2,f.r*.46,0,0,TAU);g.stroke();const a=f.face,x=f.x+Math.cos(a)*f.r*2,y=f.y+Math.sin(a)*f.r*2;g.save();g.translate(x,y);g.rotate(a);g.fillStyle=CL[f.i];g.beginPath();g.moveTo(12,0);g.lineTo(-7,-9);g.lineTo(-7,9);g.fill();g.restore()}
  const mv=Math.hypot(f.vx,f.vy)>50,fl=f.k.fly,by=fl?-10+Math.sin(T*4)*6:mv?-Math.abs(Math.sin(T*13))*6:0,s=f.r/34*.64*(f.atk>0?1.1:1);
  if(f.dash>0){g.globalAlpha=.3;for(let i=1;i<4;i++)creature(g,f.key,f.x-f.vx*.022*i,f.y-f.vy*.022*i,s,T,{flip:Math.cos(f.face)<0})}g.globalAlpha=f.flash>0&&(T*40|0)%2?.45:1;if(f.inv&&f.dash>0)g.globalAlpha=.65;
  creature(g,f.key,f.x,f.y+by-4,s,T,{flip:Math.cos(f.face)<0,walk:mv?Math.sin(T*13):0});g.globalAlpha=1;
  if(f.sh>0){g.strokeStyle=f.i?'#bffbf2':'#ffe066';g.lineWidth=2+5*f.sh/Math.max(1,f.msh);g.beginPath();g.arc(f.x,f.y-4,f.r*1.75,0,TAU);g.stroke()}if(f.guard>0){ov(g,'#ffc94d44',f.x,f.y,f.r*1.7,f.r*1.7,0,6)}if(f.slow>0){for(let i=0;i<3;i++)ov(g,'#6a4fb0',f.x+(i-1)*16,f.y-f.r*1.8+Math.sin(T*7+i)*4,6,8,0,3)}}
 for(const s of b.S){const a=Math.atan2(s.vy||0,s.vx||1),c=CC[s.i];if(s.lob){g.save();g.translate(s.x,s.y-s.z);g.rotate(T*7);sh(g,s.i?'#f2806a':'#ff7a2e','M-22-8L-6-24L18-18L24 6L6 24L-18 16Z',5);ov(g,s.i?'#ffd9c9':'#ffe066',-2,-4,7,7,0,0);g.restore();continue}
  if(s.look==='hook'){const f=b.f[s.i];g.lineWidth=7;g.strokeStyle=INK;g.setLineDash([12,9]);g.beginPath();g.moveTo(f.x,f.y);g.lineTo(s.x,s.y);g.stroke();g.setLineDash([])}
  g.save();g.translate(s.x,s.y);g.rotate(a);const r=s.r;
  if(s.look==='wave'){g.lineWidth=20;g.strokeStyle=INK;g.beginPath();g.arc(-r,0,r*1.35,-.85,.85);g.stroke();g.lineWidth=12;g.strokeStyle='#6fe3da';g.stroke();g.lineWidth=4;g.strokeStyle='#fff';g.stroke()}
  else if(s.look==='lance')sh(g,'#ffd9cb','M34 0L-20-9L-34 0L-20 9Z',4);
  else if(s.look==='bolt'){ln(g,'#ffe066','M-38 6L-14-8L-6 7L14-7L34 0',6)}
  else if(s.look==='hook'){ln(g,'#ffe9c9','M-16 0H22M8-20C24-14 24 14 8 20',8)}
  else if(s.look==='shard')sh(g,'#f2806a','M12 0L-8-8L-8 8Z',4);
  else{g.globalAlpha=.4;g.fillStyle=s.look==='ink'?'#6a4fb0':c;g.beginPath();g.moveTo(0,-r);g.lineTo(-r*3.4,0);g.lineTo(0,r);g.fill();g.globalAlpha=1;ov(g,s.look==='ink'?'#3b2470':c,0,0,r+2,r+2,0,4);ov(g,s.look==='ink'?'#b59cf0':CL[s.i],r*.15,-r*.2,r*.5,r*.5,0,0)}
  g.restore()}
 for(const f of b.fx){const q=f.a/f.l;g.globalAlpha=1-q;if(f.t==='num'){g.font='700 34px "Alegreya Sans",sans-serif';g.textAlign='center';g.lineWidth=8;g.strokeStyle=INK;g.strokeText(f.v,f.x,f.y-q*44);g.fillStyle=f.h?'#b8f5a8':'#fff';g.fillText(f.v,f.x,f.y-q*44)}
  else if(f.t==='burst'){g.strokeStyle=CL[f.c];g.lineWidth=5;for(let i=0;i<7;i++){const a=i/7*TAU+f.x,u=10+q*34;g.beginPath();g.moveTo(f.x+Math.cos(a)*u,f.y+Math.sin(a)*u);g.lineTo(f.x+Math.cos(a)*(u+12),f.y+Math.sin(a)*(u+12));g.stroke()}}
  else if(f.t==='boom'){g.globalAlpha=(1-q)*.75;ov(g,CC[f.c],f.x,f.y,f.r*(.3+.7*Math.sqrt(q)),null,0,0);ov(g,CL[f.c],f.x,f.y,f.r*(.6*(1-q)),null,0,0)}
  else if(f.t==='slash'){g.strokeStyle=CL[f.c];g.lineWidth=22*(1-q);g.beginPath();g.arc(f.x,f.y,f.r*.82,f.q-1.1,f.q-1.1+2.2*Math.min(1,q*1.6));g.stroke()}g.globalAlpha=1}
 if(b.t>40&&!b.over){g.strokeStyle=`rgba(255,90,60,${.5+.3*Math.sin(T*9)})`;g.lineWidth=26;g.strokeRect(13,13,b.W-26,b.H-26)}
 // bars
 g.setTransform(B.r,0,0,B.r,0,0);const bw=Math.min(w*.5-64,560);for(const f of b.f){const R=f.i,x=R?w-14-bw:14;g.fillStyle='#1c0a1a';g.beginPath();g.roundRect(x-3,30,bw+6,22,6);g.fill();const q=Math.max(0,f.hp/f.k.hp)*bw;g.fillStyle=R?'#58c9c4':'#f0703c';g.fillRect(R?x+bw-q:x,33,q,16);const sh=Math.min(bw,f.sh/f.k.hp*bw);g.fillStyle='#fff0d6';g.fillRect(R?x+bw-sh:x,33,sh,5);
  const c=1-clamp(f.cd/f.k.s.cd,0,1);g.fillStyle='#1c0a1a';g.fillRect(x,55,bw,7);g.fillStyle=c>=1?'#ffc94d':'#a98a9f';g.fillRect(R?x+bw-c*bw:x,55,c*bw,7);
  g.font=`700 ${w<520?15:19}px "Alegreya Sans",sans-serif`;g.textAlign=R?'right':'left';g.fillStyle='#fff0d6';g.fillText(f.k.n,R?w-14:14,23)}
 if(touch&&ctl.includes('human'))for(const p of pads()){const f=b.f[p.i];let dx=0,dy=0;for(const i in ptr){const q=ptr[i];if(q.i===p.i&&q.k==='s'){dx=clamp(q.x-q.ox,-p.u*.8,p.u*.8);dy=clamp(q.y-q.oy,-p.u*.8,p.u*.8)}}ov(g,'#1c0a1a66',...p.s,p.u,p.u,0,2);ov(g,'#fff0d6b0',p.s[0]+dx,p.s[1]+dy,p.u*.45,null,0,2);ov(g,CC[p.i]+'c0',...p.a,p.u*.8,null,0,3);ov(g,f.cd<=0?'#ffc94dd0':'#8a7085a0',...p.b,p.u*.62,null,0,3);g.fillStyle=INK;g.textAlign='center';g.font=`700 ${p.u*.3}px "Alegreya Sans",sans-serif`;g.fillText('Attack',p.a[0],p.a[1]+p.u*.1);g.fillText('Special',p.b[0],p.b[1]+p.u*.1)}
 if(b.wait>0||paused){g.fillStyle='#1c0a1a88';g.fillRect(0,0,w,h);g.textAlign='center';g.fillStyle='#fff0d6';g.font=`700 ${clamp(w*.07,36,84)}px "Grenze Gotisch",serif`;g.fillText(paused?'Paused':b.wait>.45?(b.sd?'Sparring ring':'To arms'):'Fight!',w/2,h*.42);const z=clamp(w*.02,16,22);g.font=`500 ${z}px "Alegreya Sans",sans-serif`;const i=one()?ctl.indexOf('human'):-1;const L=i>=0?[`Attack: ${b.f[i].k.wt}`,`Special: ${b.f[i].k.st}`]:[b.f[0].k.n+': '+b.f[0].k.st,b.f[1].k.n+': '+b.f[1].k.st];if(!touch)L.push(i>=0?'WASD or arrows, Space to attack, E for special':'Hearth: WASD, Space, E.  Undertow: arrows, Enter, /');L.forEach((s,j)=>g.fillText(s,w/2,h*.42+44+j*(z*1.4),w-30))}}
/* ---------- Title scene ---------- */
function drawTitle(){const g=sg,r=B.r||1,w=sc.clientWidth,h=sc.clientHeight;g.setTransform(r,0,0,r,0,0);g.fillStyle='#b93c24';g.fillRect(0,0,w,h);g.fillStyle='#0e5f68';g.beginPath();g.moveTo(w*.56,0);g.bezierCurveTo(w*.44,h*.2,w*.6,h*.36,w*.47,h*.8);g.lineTo(w*.44,h);g.lineTo(w,h);g.lineTo(w,0);g.fill();
 const mn=Math.min(w,h);g.fillStyle='#d65a34';g.beginPath();g.arc(w*.2,h*.26,mn*.3,0,TAU);g.fill();g.fillStyle='#f0883a';g.beginPath();g.arc(w*.2,h*.26,mn*.2,0,TAU);g.fill();ov(g,'#1a8086',w*.8,h*.26,mn*.3,null,0,0);ov(g,'#bdeae3',w*.8,h*.26,mn*.19,null,0,0);ov(g,'#1a8086',w*.8+mn*.07,h*.26-mn*.03,mn*.15,null,0,0);
 const ht=$('menu').offsetHeight,gy=clamp(h-ht-2,h*.3,h*.72);g.fillStyle='#7c2320';g.beginPath();g.moveTo(0,gy-h*.09);g.quadraticCurveTo(w*.14,gy-h*.17,w*.28,gy-h*.04);g.quadraticCurveTo(w*.4,gy-h*.1,w*.5,gy);g.lineTo(w*.5,h);g.lineTo(0,h);g.fill();g.fillStyle='#0a444c';g.beginPath();g.moveTo(w,gy-h*.09);for(let i=0;i<5;i++)g.quadraticCurveTo(w*(.95-i*.1),gy-h*(.14-i*.02),w*(.9-i*.1),gy-h*(.06-i*.012));g.lineTo(w*.5,h);g.lineTo(w,h);g.fill();
 g.fillStyle='#2a1126';g.beginPath();g.moveTo(0,gy);g.quadraticCurveTo(w*.5,gy-h*.05,w,gy);g.lineTo(w,h);g.lineTo(0,h);g.fill();
 const s=Math.min(w/1250,h/760,gy/385),t=calm?0:T;const L=[['moth',.07,-200,.85],['tort',.08,-62,1],['ram',.2,-66,.95],['fox',.31,-62,.9],['cinder',.395,-50,.62],['hearth',.27,-215,1.15]],R=[['jelly',.93,-200,.85],['reef',.92,-64,1],['crab',.8,-62,.95],['squid',.69,-64,.9],['brine',.605,-50,.62],['warden',.73,-215,1.15]];
 for(const[k,x,y,z]of[L[5],R[5],...L.slice(0,5),...R.slice(0,5)])if(!(w<620&&/fox|squid|tort|reef/.test(k)))creature(g,k,w*(w<620?(x<.5?x*1.05:1-(1-x)*1.05):x),gy+y*s*1.02-(w<620?10:0)+Math.sin(t*2+x*20)*(/moth|jelly|hearth|warden/.test(k)?7:1.5),s*z*(w<620?1.5:1),t+x*9,{flip:x>.5})}
function drawCards(){for(const s of[0,1]){const c=$('c'+s),g=c.getContext('2d'),p=info[s];if(!p)continue;g.clearRect(0,0,300,300);ov(g,s?'#1a8086':'#d65a34',150,158,132,132,0,0);ov(g,'#0003',150,262,86,14,0,0);creature(g,p.k,150,K[p.k].sov?176:166,1.1,calm?0:T,{flip:s===1})}}
/* ---------- Loop ---------- */
let last=0;function frame(n){requestAnimationFrame(frame);const dt=Math.min(.05,(n-last)/1000||0);last=n;tick(dt)}
function tick(dt){T+=dt;layout();
 if(mode==='title'){drawTitle();return}
 if(mode==='duel'){if(!paused&&$('help').hidden){let k=Math.max(1,Math.ceil(dt/.0167));for(let i=0;i<k;i++){const q=dt/k,I=[0,1].map(i=>duel.wait>0?{}:ctl[i]==='human'?input(i):duelAI(duel,duel.f[i],lvl,q));step(duel,q,I)}for(const e of new Set(duel.ev))play(e);duel.ev.length=0}drawDuel();if(duel.over>1.5)endDuel();return}
 if(mode==='clash'){clash.t+=dt;if(clash.t>1.05){const{p,q,c,r}=clash,a=p.side?q:p,b=p.side?p:q;drawBoard(dt);startDuel(a,b,aff(c,r,G.ang));return}}
 if(anim){anim.t+=dt;if(anim.t>=anim.d)land()}
 else if(mode==='board'&&!human()&&$('help').hidden){aiT+=dt;if(aiT>.45&&!plan){plan=think(G,lvl);const r=plan&&thinkRite(G,lvl,plan);if(r){if(r==='ward'){plan.p.ward=30;G.rites[G.turn].ward=0;G.rited=1;note=`${COURT[G.turn]} wards its ${K[plan.p.k].n}.`;play('rite');panels()}else{rite(r);plan=null}aiT=r==='ward'?-.5:-.6}}else if(aiT>.75&&plan){const p=plan;plan=null;aiT=0;go(p.p,p.c,p.r)}}
 drawBoard(dt);drawCards()}
/* ---------- Menus ---------- */
function showTitle(){mode='title';$('title').hidden=false;$('over').hidden=true;$('mC').hidden=!load();ar.hidden=true;$('pause').hidden=true}
function begin(a,c,g){ctl=c;G=g||newGame();info=[null,null];sel=null;legal=[];warding=false;anim=null;clash=0;plan=null;note='';aiT=0;spar=false;dialShown=G.ang;mode='board';$('title').hidden=true;$('over').hidden=true;cur=[4,c[0]==='human'?7:1];layout();panels();save();play('rite')}
const setL=n=>{lvl=n;for(const b of $('lvl').children)b.setAttribute('aria-pressed',+b.dataset.l===n)};setL(1);
for(const b of $('lvl').children)b.onclick=()=>setL(+b.dataset.l);
$('mE').onclick=()=>begin(0,['human','ai']);$('mT').onclick=()=>begin(0,['ai','human']);$('m2').onclick=()=>begin(0,['human','human']);$('mC').onclick=()=>{const s=load();if(s){setL(s.lvl);begin(0,s.ctl,s.G)}};
for(const[i,d]of[['sA','fox'],['sB','squid']]){$(i).innerHTML=KEYS.map(k=>`<option value="${k}">${K[k].n}</option>`).join('');$(i).value=d}
$('mS').onclick=()=>{const p=k=>({k,side:K[k].side,hp:K[k].hp,ward:0});ctl=['human','ai'];spar=true;$('title').hidden=true;play('clash');startDuel(p($('sA').value),p($('sB').value),0);duel.sd=1};
const help=o=>{$('help').hidden=!o;if(o)$('hX').focus()};$('mH').onclick=$('bHelp').onclick=()=>help(1);$('hX').onclick=()=>help(0);$('hX').textContent='Close';
$('bMenu').onclick=()=>{if(mode==='board'&&!anim){save();showTitle()}};$('oB').onclick=()=>{G=null;showTitle()};
$('bSnd').onclick=()=>{snd=!snd;$('bSnd').textContent=snd?'Sound on':'Sound off'};
window.__hu={tick,get:()=>({G,mode,duel,ctl,anim}),auto(){ctl=['ai','ai']},stop(){frame=()=>{}},setL};
window.claude?.hot?.snapshot?.(()=>pack()||{});
const boot=s=>{if(s&&s.G){setL(s.lvl);begin(0,s.ctl,s.G)}else showTitle();requestAnimationFrame(frame)};
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data);
}
