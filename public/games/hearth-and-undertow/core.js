"use strict";
/* ---------- Creatures ---------- */
const COURT=['Hearth','Undertow'];
const K={
// role: move range, fly; hp, speed, primary w, special s; rg = range the computer likes; v = board value; R = duel rating
cinder:{n:'Cinderling',side:0,mv:3,hp:62,sp:330,v:3,R:0.62,rg:260,w:{t:'shot',sp:760,d:9.5,r:9,range:430,cd:.42},s:{t:'dash',cd:3,use:330,dur:.2,v:950},wt:'Quick short-range sparks',st:'Dart: a dodge that nothing can hit'},
brine:{n:'Brinelet',side:1,mv:3,hp:72,sp:310,v:3,R:0.62,rg:290,w:{t:'shot',sp:560,d:13,r:15,range:480,cd:.55},s:{t:'dash',cd:3,use:330,dur:.2,v:900},wt:'Fat, slower bubbles',st:'Slip: a dodge that nothing can hit'},
ram:{n:'Kiln Ram',side:0,mv:4,hp:78,sp:330,v:6,R:1,rg:70,w:{t:'melee',d:13.5,reach:125,cd:.5},s:{t:'charge',cd:2.4,use:480,dur:.38,v:1250,d:16},wt:'Horn swipe, close range',st:'Charge: a long ramming rush'},
crab:{n:'Anchor Crab',side:1,mv:4,hp:102,sp:310,v:6,R:1,rg:70,w:{t:'melee',d:19,reach:125,cd:.55},s:{t:'hook',cd:2.6,use:620,d:11.5},wt:'Claw snap, close range',st:'Anchor: hooks the enemy and drags it in'},
heron:{n:'Glass Heron',side:0,mv:3,hp:90,sp:300,v:6,R:0.95,rg:640,w:{t:'shot',sp:1250,d:28,r:8,range:1500,cd:1.05,look:'lance'},s:{t:'ring',cd:4,use:260,n:10,sp:620,d:14,r:9,range:420},wt:'Fast glass lances, long range',st:'Shatter: a burst of shards all around'},
eel:{n:'Bolt Eel',side:1,mv:3,hp:82,sp:310,v:6,R:0.95,rg:580,w:{t:'shot',sp:1150,d:20,r:9,range:1400,cd:.9,look:'bolt'},s:{t:'dash',cd:3.2,use:300,dur:.26,v:1150,trail:1},wt:'Lightning bolts, long range',st:'Slither: dodge, leaving live current behind'},
moth:{n:'Lantern Moth',side:0,mv:3,fly:1,hp:56,sp:350,v:7,R:1.07,rg:360,w:{t:'shot',n:3,spread:.2,sp:640,d:5.7,r:10,range:620,cd:.75},s:{t:'shots',cd:4.2,use:700,n:4,spread:.7,sp:380,d:6.4,r:12,range:1100,home:2.6},wt:'Three-way burning dust',st:'Lanterns: four that seek the enemy'},
jelly:{n:'Veil Jelly',side:1,mv:3,fly:1,hp:59,sp:300,v:7,R:1.07,rg:330,w:{t:'shot',n:2,spread:.5,sp:430,d:6.8,r:12,range:900,cd:.85,home:2.2},s:{t:'nova',cd:4,use:210,rad:260,sp:700,d:12,kb:600},wt:'Paired stingers that drift after the enemy',st:'Pulse: a shockwave that shoves'},
fox:{n:'Cinder Fox',side:0,mv:4,hp:85,sp:400,v:6,R:0.97,rg:340,w:{t:'shot',sp:820,d:13,r:10,range:640,cd:.5},s:{t:'dash',cd:3.2,use:330,dur:.3,v:1050,trail:1},wt:'Rapid fire darts',st:'Firetrail: dash, leaving flames behind'},
squid:{n:'Inkwisp',side:1,mv:4,hp:70,sp:370,v:6,R:0.97,rg:340,w:{t:'shot',sp:740,d:9,r:13,range:640,cd:.55,slow:.5,look:'ink'},s:{t:'pool',cd:4,use:560,rad:130,dur:3.2,d:9,slow:1},wt:'Ink shots that slow',st:'Ink pool: a patch that slows and stings'},
tort:{n:'Slag Tortoise',side:0,mv:3,hp:165,sp:205,v:8,R:1.2,rg:470,w:{t:'lob',d:30,rad:115,range:720,cd:1.2,dur:.7},s:{t:'guard',cd:5,use:9999,dur:1.6},wt:'Lobbed slag that explodes',st:'Shell up: shrugs off most damage, briefly'},
reef:{n:'Reef Colossus',side:1,mv:3,hp:158,sp:200,v:8,R:1.2,rg:430,w:{t:'lob',d:21,rad:100,range:700,cd:1.35,dur:.75,shards:6},s:{t:'nova',cd:4.5,use:380,rad:430,sp:620,d:20,kb:350},wt:'Lobbed coral that splinters',st:'Slam: a wide ring across the floor'},
hearth:{n:'The Hearthmother',side:0,mv:2,fly:1,hp:100,sp:310,v:26,R:2,rg:430,sov:1,w:{t:'shot',n:2,spread:.35,sp:600,d:6,r:12,range:1000,cd:.62,home:1.8},s:{t:'ring',cd:4.5,use:420,n:16,sp:480,d:7.5,r:13,range:800},wt:'Paired embers that curve to the enemy',st:'Sunburst: fire in every direction'},
warden:{n:'The Tidewarden',side:1,mv:2,fly:1,hp:150,sp:300,v:26,R:2,rg:420,sov:1,w:{t:'shot',sp:560,d:17.5,r:34,range:900,cd:.72,pierce:1,look:'wave'},s:{t:'pool',cd:5,use:560,rad:170,dur:3.2,d:10,pull:1},wt:'Broad waves that pass through crystal',st:'Whirlpool: drags the enemy toward its heart'}};
const KEYS=Object.keys(K);
const BACK=[['tort','heron','fox','moth','hearth','moth','fox','heron','tort'],['reef','eel','squid','jelly','warden','jelly','squid','eel','reef']];
const FRONT=[[[1,'cinder'],[2,'ram'],[3,'cinder'],[4,'cinder'],[5,'cinder'],[6,'ram'],[7,'cinder']],[[1,'brine'],[2,'crab'],[3,'brine'],[4,'brine'],[5,'brine'],[6,'crab'],[7,'brine']]];
const STONES=[[1,4],[4,4],[7,4]],STEP=Math.PI/12,TAU=Math.PI*2;
const QUIET=40;const clamp=(v,a,b)=>v<a?a:v>b?b:v,isStone=(c,r)=>r===4&&(c===1||c===4||c===7);
/* ---------- Board rules ---------- */
function newGame(){const P=[];let id=0;for(const s of[0,1]){BACK[s].forEach((k,c)=>P.push({id:id++,side:s,k,c,r:s?0:8,hp:K[k].hp,ward:0}));FRONT[s].forEach(([c,k])=>P.push({id:id++,side:s,k,c,r:s?1:7,hp:K[k].hp,ward:0}))}
 return{P,turn:0,ply:0,ang:Math.PI/2,rites:[{ward:1,haste:1,dial:1},{ward:1,haste:1,dial:1}],rited:0,extra:0,quiet:0,hold:[0,0],win:null}}
const aff=(c,r,a)=>clamp(((c-4)*Math.cos(a)+(r-4)*Math.sin(a))/4*.8,-1,1); // + favours Hearth
const favour=(side,c,r,a)=>side?-aff(c,r,a):aff(c,r,a);
const shieldFor=(p,c,r,a)=>{const f=favour(p.side,c,r,a);return Math.round((f>.08?K[p.k].hp*.35*f:0)+p.ward)};
function grid(P){const g=new Array(81).fill(null);for(const p of P)g[p.r*9+p.c]=p;return g}
function moves(p,g){const out=[],k=K[p.k];
 if(k.fly){for(let r=Math.max(0,p.r-k.mv);r<=Math.min(8,p.r+k.mv);r++)for(let c=Math.max(0,p.c-k.mv);c<=Math.min(8,p.c+k.mv);c++){const q=g[r*9+c];if(!q||q.side!==p.side)out.push([c,r])}return out}
 const seen=new Uint8Array(81);seen[p.r*9+p.c]=1;let f=[[p.c,p.r]];
 for(let d=0;d<k.mv;d++){const n=[];for(const[c,r]of f)for(const[x,y]of[[1,0],[-1,0],[0,1],[0,-1]]){const a=c+x,b=r+y;if(a<0||b<0||a>8||b>8||seen[b*9+a])continue;seen[b*9+a]=1;const q=g[b*9+a];if(q){if(q.side!==p.side)out.push([a,b])}else{out.push([a,b]);n.push([a,b])}}f=n}
 return out}
const held=(P,s)=>P.filter(p=>p.side===s&&isStone(p.c,p.r)).length;
function winP(a,d,c,r,ang){const e=p=>K[p.k].R*(p.hp+shieldFor(p,c,r,ang))/K[p.k].hp*(1+.15*Math.max(0,favour(p.side,c,r,ang)));return 1/(1+Math.pow(e(d)/e(a),2.6))}
function beginTurn(G){const s=G.turn;G.rited=0;G.extra=0;
 G.hold[s]=held(G.P,s)===3?G.hold[s]+1:0;if(G.hold[s]>=3){G.win={side:s,why:'stones'};return}
 for(const p of G.P)if(p.side===s){const h=isStone(p.c,p.r)?6:favour(s,p.c,p.r,G.ang)>.25?3:0;p.hp=Math.min(K[p.k].hp,p.hp+h)}}
function endMove(G){for(const s of[0,1]){if(!G.P.some(p=>p.side===s&&K[p.k].sov)){const o=G.P.some(p=>p.side!==s&&K[p.k].sov);G.win={side:o?1-s:-1,why:'sov'};return}}
 if(G.extra>0){G.extra--;return}
 G.ply++;G.quiet++;if(G.quiet>=QUIET){const t=[0,1].map(s=>G.P.reduce((a,p)=>a+(p.side===s?p.hp:0),0));G.win={side:t[0]===t[1]?-1:t[0]>t[1]?0:1,why:'quiet'};return}G.ang+=STEP;G.turn=1-G.turn;beginTurn(G)}
/* ---------- Computer: board ---------- */
function think(G,lvl){const me=G.turn,P=G.P,g=grid(P),ang=G.ang,next=ang+STEP,val=p=>K[p.k].v;let best=null;
 const es=P.find(p=>p.side!==me&&K[p.k].sov)||P[0],urge=clamp((G.quiet-5)/9,0,2.2),tot=s=>P.reduce((a,p)=>a+(p.side===s?p.hp:0),0),press=tot(me)>tot(1-me)*.8?1:.5;
 const myHold=held(P,me);
 for(const p of P)if(p.side===me)for(const[c,r]of moves(p,g)){const q=g[r*9+c];let s=0,pw=1;
  if(q){pw=winP(p,q,c,r,ang);s+=pw*val(q)*(K[q.k].sov?1.2:1)-(1-pw)*val(p)*(K[p.k].sov?2:1)}
  // resulting position, assuming the duel is won
  const oc=p.c,or=p.r,oh=p.hp;g[or*9+oc]=null;g[r*9+c]=p;p.c=c;p.r=r;if(q)p.hp=oh*.6;const R=q?P.filter(x=>x!==q):P;
  let worst=0;const mh=held(R,me),fh=held(R,1-me);let broken=false,fthird=false;
  for(const e of R)if(e.side!==me)for(const[a,b]of moves(e,g)){const t=g[b*9+a];if(isStone(a,b)&&!isStone(e.c,e.r)&&fh===2&&!t)fthird=true;if(t){const ep=winP(e,t,a,b,next);const ev=ep*val(t)*(K[t.k].sov?1.8:1)-(1-ep)*val(e)*(K[e.k].sov?1.2:1);if(ev>worst)worst=ev;if(mh===3&&isStone(a,b)&&ep>.15)broken=true}}
  s-=worst*(lvl===0?.3:.85)*pw*(1-urge*.3*press);
  s+=(mh-myHold)*2.2*pw;if(mh===3)s+=(broken?5:G.hold[me]>=2?200:9)*pw;if(fh===3)s-=G.hold[1-me]>=2?150:9+8*G.hold[1-me];else if(fthird)s-=5;
  s+=favour(me,c,r,next)*.5-favour(me,oc,or,next)*.35;
  if(!K[p.k].sov)s+=(Math.abs(or-4)-Math.abs(r-4))*.22+(STONES.some(([x,y])=>Math.abs(x-c)+Math.abs(y-r)<=1)?.25:0);else s-=Math.abs(r-(me?0:8))*.5;
  if(q)s+=urge*2.5*press;else s+=urge*press*.8*(Math.max(Math.abs(oc-es.c),Math.abs(or-es.r))-Math.max(Math.abs(c-es.c),Math.abs(r-es.r)));
  if(oh<K[p.k].hp*.45&&!q)s+=favour(me,c,r,next)>.25||isStone(c,r)?.8:0;
  g[or*9+oc]=p;g[r*9+c]=q;p.c=oc;p.r=or;p.hp=oh;
  s+=Math.random()*[2.4,.7,.25][lvl];
  if(!best||s>best.s)best={p,c,r,s,q,pw}}
 return best}
function thinkRite(G,lvl,m){const s=G.turn,R=G.rites[s];if(G.rited||lvl===0&&Math.random()<.6)return null;
 const sum=G.P.reduce((t,p)=>t+(p.side===s?favour(s,p.c,p.r,G.ang)*Math.min(8,K[p.k].v):0),0);
 if(R.dial&&G.ply>6&&sum<-22)return'dial';
 if(R.ward&&m.q&&(K[m.q.k].sov||K[m.p.k].v>=6)&&m.pw<.75)return'ward';
 if(R.haste&&G.ply>9&&!m.q&&(held(G.P,s)===1||Math.random()<.1))return'haste';return null}
/* ---------- Duel engine ---------- */
function newDuel(a,b,af,W,H){ // a = Hearth piece, b = Undertow piece (or any sides for sparring); index is the arena side
 const mk=(p,i)=>{const k=K[p.k],f=i?-af:af,sh=(f>.08?k.hp*.35*f:0)+(p.ward||0);return{i,k,key:p.k,p,x:W*(i?.84:.16),y:H/2,vx:0,vy:0,kx:0,ky:0,face:i?Math.PI:0,hp:p.hp,sh:Math.round(sh),msh:Math.round(sh),pow:1+Math.max(0,f)*.15,rl:.3,cd:1.2,dash:0,dv:0,da:0,guard:0,slow:0,flash:0,atk:0,r:p.k==='tort'||p.k==='reef'||k.sov?42:34,ai:{t:0,s:1,err:0,d:0,tx:0}}};
 const X=[],add=(x,y,r)=>{X.push({x,y,r,hp:4,m:4,back:0},{x:W-x,y:H-y,r,hp:4,m:4,back:0})};
 add(W*(.3+Math.random()*.06),H*(.22+Math.random()*.14),44);add(W*(.38+Math.random()*.06),H*(.66+Math.random()*.12),36);if(Math.random()<.6)add(W*.17,H*(.74+Math.random()*.08),30);
 return{W,H,f:[mk(a,0),mk(b,1)],S:[],Z:[],V:[],X,fx:[],ev:[],mote:null,mt:7,t:0,wait:0,over:0,af}}
const angd=(a,b)=>{let d=(b-a)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d};
function hurt(b,f,d,x,y){if(f.dash>0&&f.inv||b.over)return 0;if(f.guard>0)d*=.15;const s=Math.min(f.sh,d);f.sh-=s;f.hp-=d-s;f.flash=.14;b.ev.push(f.guard>0?'block':'hit');b.fx.push({t:'num',x:f.x,y:f.y-f.r-14,v:Math.max(1,Math.round(d)),a:0,l:.7},{t:'burst',x:x??f.x,y:y??f.y,a:0,l:.3,c:1-f.i});b.shake=Math.min(1,(b.shake||0)+d/40);return d}
function explode(b,x,y,rad,d,i,shards){b.fx.push({t:'boom',x,y,r:rad,a:0,l:.4,c:i});b.ev.push('boom');const e=b.f[1-i];if(Math.hypot(e.x-x,e.y-y)<rad+e.r*.6)hurt(b,e,d,e.x,e.y);for(const c of b.X)if(c.hp>0&&Math.hypot(c.x-x,c.y-y)<rad+c.r)c.hp-=2;
 if(shards)for(let n=0;n<shards;n++){const a=n/shards*TAU+.3;b.S.push({i,x,y,vx:Math.cos(a)*520,vy:Math.sin(a)*520,r:10,d:6,l:.45,look:'shard'})}}
function shoot(b,f,w,a,full){const n=w.n||1;for(let j=0;j<n;j++){const q=full?a+j/n*TAU:a+(j-(n-1)/2)*(w.spread||0);b.S.push({i:f.i,x:f.x+Math.cos(q)*f.r*.8,y:f.y+Math.sin(q)*f.r*.8,vx:Math.cos(q)*w.sp,vy:Math.sin(q)*w.sp,r:w.r,d:w.d*f.pow,l:w.range/w.sp,home:w.home||0,pierce:w.pierce,slow:w.slow||0,look:w.look||(f.k.side?'bub':'spark')})}}
function act(b,f,e,a,w,spec){const da=Math.atan2(e.y-f.y,e.x-f.x),D=Math.hypot(e.x-f.x,e.y-f.y);f.face=a;f.atk=.22;
 switch(w.t){
 case'shot':case'shots':shoot(b,f,w,a);b.ev.push(w.look==='lance'||w.look==='bolt'?'zap':'shot');break;
 case'ring':shoot(b,f,w,a,1);b.ev.push('boom');break;
 case'melee':b.fx.push({t:'slash',x:f.x,y:f.y,r:w.reach,q:a,a:0,l:.18,c:f.i});b.ev.push('swing');if(D<w.reach+e.r&&Math.abs(angd(a,da))<1.15){hurt(b,e,w.d*f.pow);e.kx+=Math.cos(da)*260;e.ky+=Math.sin(da)*260}
  for(const c of b.X)if(c.hp>0&&Math.hypot(c.x-f.x,c.y-f.y)<w.reach+c.r&&Math.abs(angd(a,Math.atan2(c.y-f.y,c.x-f.x)))<1.1)c.hp-=2;break;
 case'lob':{const L=clamp(Math.abs(angd(a,da))<.45?D:w.range*.7,60,w.range);b.S.push({i:f.i,lob:1,x:f.x,y:f.y,x0:f.x,y0:f.y,x1:clamp(f.x+Math.cos(a)*L,40,b.W-40),y1:clamp(f.y+Math.sin(a)*L,40,b.H-40),a:0,l:w.dur*(.6+.5*L/w.range),r:18,d:w.d*f.pow,rad:w.rad,shards:w.shards});b.ev.push('lob');break}
 case'dash':case'charge':f.dash=f.dashT=w.dur;f.dv=w.v;f.da=w.t==='dash'&&f.mv?f.ma:a;f.inv=w.t==='dash';f.ram=w.d||0;f.trail=w.trail||0;b.ev.push('dash');break;
 case'hook':b.S.push({i:f.i,x:f.x,y:f.y,vx:Math.cos(a)*980,vy:Math.sin(a)*980,r:20,d:w.d*f.pow,l:.72,hook:1,look:'hook'});b.ev.push('lob');break;
 case'nova':b.V.push({i:f.i,x:f.x,y:f.y,r:30,m:w.rad,sp:w.sp,d:w.d*f.pow,kb:w.kb});b.ev.push('boom');break;
 case'pool':{const L=Math.min(D,560),on=Math.abs(angd(a,da))<.5;b.Z.push({i:f.i,x:f.x+Math.cos(a)*(on?L:340),y:f.y+Math.sin(a)*(on?L:340),r:w.rad,l:w.dur,m:w.dur,arm:.35,d:w.d*f.pow,slow:w.slow,pull:w.pull});b.ev.push('lob');break}
 case'guard':f.guard=w.dur;b.ev.push('block')}}
function step(b,dt,I){if(b.wait>0){b.wait-=dt;return}b.t+=dt;b.shake=Math.max(0,(b.shake||0)-dt*3);
 for(const x of b.fx)x.a+=dt;b.fx=b.fx.filter(x=>x.a<x.l);
 if(b.over){b.over+=dt;return}
 for(const f of b.f){const e=b.f[1-f.i],n=I[f.i]||{},k=f.k;f.rl-=dt;f.cd-=dt;f.atk-=dt;f.flash-=dt;f.slow-=dt;f.guard-=dt;
  let mx=n.x||0,my=n.y||0,m=Math.hypot(mx,my);if(m>1){mx/=m;my/=m;m=1}f.mv=m>.15;
  if(f.mv){f.ma=Math.atan2(my,mx);if(!n.fire)f.face=f.ma}
  let a=n.aim;if(a==null){a=f.face;const t=Math.atan2(e.y-f.y,e.x-f.x);if(Math.abs(angd(a,t))<.41)a=t}else f.face=a;
  const sp=k.sp*(f.slow>0?.55:1)*(f.guard>0?.5:1);
  if(f.dash>0){f.dash-=dt;f.vx=Math.cos(f.da)*f.dv;f.vy=Math.sin(f.da)*f.dv;if(f.trail&&(f.tt=(f.tt||0)-dt)<=0){f.tt=.06;b.Z.push({i:f.i,x:f.x,y:f.y,r:38,l:2.2,m:2.2,arm:.15,d:14*f.pow,fire:1})}
   if(f.ram&&Math.hypot(e.x-f.x,e.y-f.y)<f.r+e.r+14){hurt(b,e,f.ram*f.pow);e.kx+=Math.cos(f.da)*700;e.ky+=Math.sin(f.da)*700;f.ram=0;f.dash=0}}
  else{const q=1-Math.exp(-14*dt);f.vx+=(mx*sp-f.vx)*q;f.vy+=(my*sp-f.vy)*q}
  f.x+=(f.vx+f.kx)*dt;f.y+=(f.vy+f.ky)*dt;const q=Math.exp(-6*dt);f.kx*=q;f.ky*=q;
  for(const c of b.X)if(c.hp>0){const dx=f.x-c.x,dy=f.y-c.y,D=Math.hypot(dx,dy)||1,o=f.r*.8+c.r-D;if(o>0){if(f.dash>0&&f.ram)c.hp=0;else{f.x+=dx/D*o;f.y+=dy/D*o}}}
  f.x=clamp(f.x,f.r+8,b.W-f.r-8);f.y=clamp(f.y,f.r+8,b.H-f.r-8);
  if(n.spec&&f.cd<=0&&f.dash<=0){f.cd=k.s.cd;act(b,f,e,a,k.s,1)}
  else if(n.fire&&f.rl<=0&&f.dash<=0&&f.guard<=0){f.rl=k.w.cd;act(b,f,e,a,k.w)}}
 {const[f,e]=b.f,dx=e.x-f.x,dy=e.y-f.y,D=Math.hypot(dx,dy)||1,o=f.r+e.r-8-D;if(o>0){f.x-=dx/D*o/2;f.y-=dy/D*o/2;e.x+=dx/D*o/2;e.y+=dy/D*o/2}}
 for(const s of b.S){const e=b.f[1-s.i];
  if(s.lob){s.a+=dt;const q=Math.min(1,s.a/s.l);s.x=s.x0+(s.x1-s.x0)*q;s.y=s.y0+(s.y1-s.y0)*q;s.z=Math.sin(q*Math.PI)*170;if(q>=1){s.dead=1;explode(b,s.x1,s.y1,s.rad,s.d,s.i,s.shards)}continue}
  s.l-=dt;if(s.l<=0)s.dead=1;
  if(s.home){const a=Math.atan2(s.vy,s.vx),v=Math.hypot(s.vx,s.vy),d=clamp(angd(a,Math.atan2(e.y-s.y,e.x-s.x)),-s.home*dt,s.home*dt);s.vx=Math.cos(a+d)*v;s.vy=Math.sin(a+d)*v}
  s.x+=s.vx*dt;s.y+=s.vy*dt;if(s.x<0||s.y<0||s.x>b.W||s.y>b.H)s.dead=1;
  if(!s.dead&&Math.hypot(e.x-s.x,e.y-s.y)<e.r+s.r*.8&&!(e.dash>0&&e.inv)){s.dead=1;hurt(b,e,s.d,s.x,s.y);if(s.slow)e.slow=Math.max(e.slow,s.slow);if(s.hook){const f=b.f[s.i],a=Math.atan2(f.y-e.y,f.x-e.x),D=Math.max(0,Math.hypot(f.x-e.x,f.y-e.y)-90);e.kx=Math.cos(a)*D*6;e.ky=Math.sin(a)*D*6}}
  if(!s.dead&&!s.pierce)for(const c of b.X)if(c.hp>0&&Math.hypot(c.x-s.x,c.y-s.y)<c.r+s.r*.5){s.dead=1;c.hp--;c.hit=.1;b.ev.push('chip');b.fx.push({t:'burst',x:s.x,y:s.y,a:0,l:.2,c:2})}}
 b.S=b.S.filter(s=>!s.dead);
 for(const v of b.V){v.r+=v.sp*dt;const e=b.f[1-v.i],D=Math.hypot(e.x-v.x,e.y-v.y);if(!v.hit&&Math.abs(D-v.r)<e.r+8&&!(e.dash>0&&e.inv)){v.hit=1;hurt(b,e,v.d);const a=Math.atan2(e.y-v.y,e.x-v.x);e.kx+=Math.cos(a)*v.kb;e.ky+=Math.sin(a)*v.kb}}
 b.V=b.V.filter(v=>v.r<v.m);
 for(const z of b.Z){z.l-=dt;z.arm-=dt;const e=b.f[1-z.i],D=Math.hypot(e.x-z.x,e.y-z.y);if(z.arm<0&&D<z.r+e.r*.4&&!(e.dash>0&&e.inv)){z.k=(z.k||0)-dt;if(z.k<=0&&!(z.fire&&e.burn>b.t)){z.k=.4;e.burn=b.t+.4;hurt(b,e,z.d*(z.fire?.4:.5))}if(z.slow)e.slow=.2}if(z.pull&&z.arm<0&&D<z.r*2.1&&D>8){e.kx-=(e.x-z.x)/D*1500*dt;e.ky-=(e.y-z.y)/D*1500*dt}}
 b.Z=b.Z.filter(z=>z.l>0);
 for(const c of b.X){if(c.hit>0)c.hit-=dt;if(c.hp<=0){if(!c.back){c.back=10;b.fx.push({t:'boom',x:c.x,y:c.y,r:c.r*1.5,a:0,l:.3,c:2});b.ev.push('break')}c.back-=dt;if(c.back<=0){if(b.f.every(f=>Math.hypot(f.x-c.x,f.y-c.y)>f.r+c.r+10)){c.back=0;c.hp=c.m}else c.back=.5}}}
 b.mt-=dt;if(!b.mote&&b.mt<=0)b.mote={x:b.W/2+(Math.random()-.5)*b.W*.12,y:b.H*(.2+Math.random()*.6)};
 if(b.mote)for(const f of b.f)if(b.mote&&Math.hypot(f.x-b.mote.x,f.y-b.mote.y)<f.r+22){const h=Math.min(15,f.k.hp-f.hp);f.hp+=h;f.cd=0;b.mote=null;b.mt=9;b.ev.push('mote');b.fx.push({t:'num',x:f.x,y:f.y-f.r-14,v:'+'+Math.round(h),a:0,l:.9,h:1})}
 if(b.t>40)for(const f of b.f)f.hp-=dt*(3+(b.t-40)*.5);
 if(b.f.some(f=>f.hp<=0)){b.over=.001;for(const f of b.f)if(f.hp<=0){b.fx.push({t:'boom',x:f.x,y:f.y,r:170,a:0,l:.8,c:f.i});b.ev.push('die')}}}
/* ---------- Computer: duel ---------- */
function duelAI(b,f,lvl,dt){const e=b.f[1-f.i],A=f.ai,dx=e.x-f.x,dy=e.y-f.y,D=Math.hypot(dx,dy)||1,to=Math.atan2(dy,dx),k=f.k;
 A.t-=dt;if(A.t<=0){A.t=.35+Math.random()*.6;if(Math.random()<.55)A.s=-A.s;A.err=(Math.random()-.5)*[.75,.3,.1][lvl];A.go=Math.random()<[.5,.88,1][lvl];A.dg=Math.random()<[.25,.7,.95][lvl];A.sp=Math.random()<[.4,.8,1][lvl]}
 let rg=k.rg;if(e.k.w.t==='melee'&&k.w.t!=='melee')rg=Math.max(rg,320);if(k.w.range)rg=Math.min(rg,k.w.range*.85);rg=Math.min(rg,b.W*.6);
 const pull=clamp((D-rg)/120,-1,1);let x=Math.cos(to)*pull-Math.sin(to)*A.s*.75,y=Math.sin(to)*pull+Math.cos(to)*A.s*.75,danger=0;
 for(const s of b.S)if(s.i!==f.i){if(s.lob){const q=Math.hypot(f.x-s.x1,f.y-s.y1);if(q<s.rad+f.r&&A.dg){x+=(f.x-s.x1)/(q||1)*2.4;y+=(f.y-s.y1)/(q||1)*2.4;danger=1}continue}
  const rx=f.x-s.x,ry=f.y-s.y,v2=s.vx*s.vx+s.vy*s.vy,t=(rx*s.vx+ry*s.vy)/v2;if(t>0&&t<.65){const px=rx-s.vx*t,py=ry-s.vy*t,m=Math.hypot(px,py);if(m<f.r+s.r+16&&A.dg){const v=Math.sqrt(v2),sg=Math.sign(-s.vy*px+s.vx*py)||1;x+=-s.vy/v*sg*2.2;y+=s.vx/v*sg*2.2;if(t<.28)danger=1}}}
 for(const z of b.Z)if(z.i!==f.i){const q=Math.hypot(f.x-z.x,f.y-z.y);if(q<z.r+f.r+20&&A.dg){x+=(f.x-z.x)/(q||1)*2;y+=(f.y-z.y)/(q||1)*2}}
 for(const v of b.V)if(v.i!==f.i&&!v.hit&&Math.abs(D-v.r)<90)danger=1;
 if(b.mote&&lvl&&Math.hypot(b.mote.x-f.x,b.mote.y-f.y)<(f.hp<k.hp*.7?420:160)){const a=Math.atan2(b.mote.y-f.y,b.mote.x-f.x);x+=Math.cos(a)*1.3;y+=Math.sin(a)*1.3}
 const g=110;if(f.x<g)x+=1.2;if(f.x>b.W-g)x-=1.2;if(f.y<g)y+=1.2;if(f.y>b.H-g)y-=1.2;
 let blocked=0;for(const c of b.X)if(c.hp>0){const q=Math.hypot(c.x-f.x,c.y-f.y),t=((c.x-f.x)*dx+(c.y-f.y)*dy)/(D*D);if(t>0&&t<1&&Math.hypot(f.x+dx*t-c.x,f.y+dy*t-c.y)<c.r+8)blocked=1;if(q<c.r+f.r+26){x+=(f.x-c.x)/q*.9-(f.y-c.y)/q*A.s*.8;y+=(f.y-c.y)/q*.9+(f.x-c.x)/q*A.s*.8}}
 const w=k.w,ld=w.sp?D/w.sp*[0,.45,.8][lvl]:w.t==='lob'?.35*lvl:0,aim=Math.atan2(dy+e.vy*ld,dx+e.vx*ld)+A.err;
 const reach=w.t==='melee'?w.reach+e.r-6:(w.range||999)+20,S=k.s;let spec=false;
 if(A.sp&&f.cd<=0){if(S.t==='guard')spec=danger;else if(S.t==='dash')spec=danger||(S.trail&&D<180);else spec=D<S.use&&!(S.t!=='nova'&&S.t!=='ring'&&S.t!=='pool'&&S.t!=='charge'&&blocked)}
 return{x,y,aim,fire:A.go&&D<reach&&(!blocked||w.t==='lob'||w.pierce||Math.random()<.3),spec:!!spec}}
