import {nearby,seat as carSeat} from './jeep.js?v=35';
import {motors,silence} from './motor.js?v=35';
import {depots} from './supply.js';
import {CLASSES,equipment,classId} from './classes.js?v=18';
import {Field} from './world.js?v=35';
import {remainingWalls,patient,Match,move,blocked,clamp,angleDiff,gameSpread,WALLS,WORLD,spawn} from './sim.js?v=35';
import {opponentInView} from './presentation.js?v=35';
import {FieldSound} from './ambience.js?v=35';
import {analogSpeed,crouchAnalogSpeed} from './life-motion.js?v=17';
import {SPRINT_SPEED,CROUCH_RUN_SPEED} from './sim.js?v=35';
import {SERVER_URL} from './config.js';
import {prefersTouch,useGameKey} from './desktop-input.js?v=36';
const $=id=>document.getElementById(id), canvas=$('world'), keys=new Set();
const touch=prefersTouch(matchMedia('(pointer:coarse)').matches,matchMedia('(hover:hover)').matches);
let field=null, mode='menu',socket=null,local=null,selfId=null,state=null,players=new Map(),viewPlayer=null,paused=false,scoreOpen=false,yaw=0,pitch=-.12,fire=false,aim=false,crouch=false,sprint=false,reload=false,moveX=0,moveZ=0,frame=0,lastSent=0,simAccum=0,lastUpdate=0,wasAlive=false,roomCode='',toastTimer,dragLook=null,connected=false;
let awareness=false,awarenessAt=0;let correctionX=0,correctionZ=0,prevX=0,prevZ=0,prevY=0,jumpSeq=0,fireSeq=0,throwSeq=0,slot='rifle',throwHeldAt=0,switchPending=false;let sound=null,ambience=null, lastCombat=0, bootTime=performance.now()/1000, menuName='Rifleman';
let desktopReady=false,hadLock=false,lockPending=false,lockTimer=0,freeLook=false,desktopTap=false,mouseButtons=new Set();
let browsing=false,busy=false,refreshing=false,lastList='';
const status=(s,error=false)=>{const el=$(browsing?'roomStatus':'status');el.textContent=s;el.classList.toggle('error',error)};
function lockRoom(value){
 busy=value;
 for(const button of $('rooms').querySelectorAll('button'))button.disabled=value||button.dataset.full==='true';
}
function showMenu(){
 $('lobby').hidden=browsing;$('rooms').hidden=!browsing;
 if(browsing)refreshRooms();
}
function enterLobby(){
 const name=$('callsign').value.replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,20);
 if(!name){status('Enter your nickname to join the lobby.',true);$('callsign').focus();return}
 $('callsign').value=name;$('callsign').blur();menuName=name;
 $('nickname').textContent=name;browsing=true;lastList='';
 $('roomList').replaceChildren();status('Looking for public rooms…');showMenu();
}
async function refreshRooms(){
 if(refreshing||busy||document.hidden||$('rooms').hidden||!browsing)return;
 refreshing=true;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const url=new URL(endpoint());url.protocol=url.protocol==='wss:'?'https:':'http:';url.pathname='/rooms';
  const res=await fetch(url,{cache:'no-store',signal:controller.signal});
  if(!res.ok)throw Error();
  const rooms=await res.json();
  if(!Array.isArray(rooms)||busy||$('rooms').hidden)return;
  const key=JSON.stringify(rooms);
  if(key!==lastList){
   const list=$('roomList'),scroll=list.scrollTop;
   list.replaceChildren();
   if(!rooms.length){const p=document.createElement('p');p.textContent='No rooms';list.append(p)}
   for(const r of rooms){
    const row=document.createElement('div'),title=document.createElement('strong'),count=document.createElement('small'),button=document.createElement('button');
    row.className='public-room';title.textContent=r.title;
    count.textContent=r.online+' online · '+(r.capacity-r.seats)+' free';
    button.disabled=r.seats>=r.capacity;button.dataset.full=String(button.disabled);
    button.textContent=button.disabled?'Full':'Join';button.setAttribute('aria-label',button.textContent+' '+r.title);
    button.onclick=()=>chooseClass(()=>join(r.id),r.requiredTeam);
    row.append(title,count,button);list.append(row);
   }
   list.scrollTop=scroll;lastList=key;
  }
  if(!$('roomStatus').classList.contains('error')||$('roomStatus').textContent.startsWith('Lobby unavailable'))status('');
 }catch{if(!busy&&!$('rooms').hidden)status('Lobby unavailable. Retrying…',true)}
 finally{clearTimeout(timer);refreshing=false}
}
setInterval(refreshRooms,4000);

function toast(s){$('toast').textContent=s;$('toast').style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.opacity=0,1900)}
function roomName(){return ($('callsign').value.trim().slice(0,20)||'Rifleman').replace(/[^\p{L}\p{N} _-]/gu,'')||'Rifleman'}
import {bureauMusic} from './bureau.js?v=26';
const score=bureauMusic(()=>mode!=='menu');
function audioStart(){try{if(!sound)sound=new (window.AudioContext||window.webkitAudioContext)({latencyHint:"interactive"});if(!ambience)ambience=new FieldSound(sound);if(sound.state==='suspended')sound.resume()}catch{}}
let shotBuffer=null;
function shotBody(w){
 if(!sound||sound.state!=='running')return;
 const t=sound.currentTime,osc=sound.createOscillator(),g=sound.createGain();
 osc.frequency.setValueAtTime(w.kind==='compact'?195:158,t);
 osc.frequency.exponentialRampToValueAtTime(54,t+.13);
 g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.23*w.recoil,t+.006);
 g.gain.exponentialRampToValueAtTime(.001,t+.22);
 osc.connect(g).connect(sound.destination);osc.start(t);osc.stop(t+.23);
}
function soundShot(volume=.12){if(!sound||sound.state!=='running')return;try{if(!shotBuffer){let d=.40,b=sound.createBuffer(1,Math.round(sound.sampleRate*d),sound.sampleRate),arr=b.getChannelData(0),rumble=0;for(let i=0;i<arr.length;i++){let t=i/sound.sampleRate,n=Math.random()*2-1;rumble=.94*rumble+.06*n;arr[i]=(n*.72*Math.exp(-t*38)+rumble*1.25*Math.exp(-t*10))*.82;}shotBuffer=b;}let src=sound.createBufferSource(),filter=sound.createBiquadFilter(),gain=sound.createGain();src.buffer=shotBuffer;filter.type='lowpass';filter.frequency.value=2800;gain.gain.value=volume;src.connect(filter);filter.connect(gain);gain.connect(sound.destination);src.start();ambience?.cue('thump',volume*.32,0,.81)}catch{}}
let impactBuffer=null;
function impactSound(volume=.07){
 if(!sound||sound.state!=='running'||volume<=0)return;
 try{
  if(!impactBuffer){const rate=sound.sampleRate,n=Math.round(rate*.16);impactBuffer=sound.createBuffer(1,n,rate);const a=impactBuffer.getChannelData(0);let low=0;for(let i=0;i<n;i++){const t=i/rate;low=.89*low+.11*(Math.random()*2-1);a[i]=(low*.72+Math.sin(t*2*Math.PI*74)*.28)*Math.exp(-t*30);}}
  const src=sound.createBufferSource(),gain=sound.createGain();src.buffer=impactBuffer;gain.gain.value=volume;src.connect(gain);gain.connect(sound.destination);src.start();
 }catch{}
}
function clickSound(){if(!sound||sound.state!=='running')return;let o=sound.createOscillator(),g=sound.createGain();o.type='triangle';o.frequency.setValueAtTime(170,sound.currentTime);o.frequency.exponentialRampToValueAtTime(65,sound.currentTime+.05);g.gain.setValueAtTime(.05,sound.currentTime);g.gain.exponentialRampToValueAtTime(.001,sound.currentTime+.07);o.connect(g);g.connect(sound.destination);o.start();o.stop(sound.currentTime+.08)}
function saveName(){menuName=roomName()}
function resetInput(){desktopTap=false;throwHeldAt=0;touchStick=false;touchPointer=null;pendingTouchPointer=null;awareness=false;awarenessAt=0;keys.clear();mouseButtons.clear();stick=lookId=fireId=null;dragLook=null;pace=targetPace=0;tapUntil=0;stickX=stickZ=lookX=lookY=0;fire=false;aim=false;crouch=false;moveX=moveZ=0;sprint=false;reload=false;document.querySelectorAll('.touchbuttons button').forEach(b=>b.classList.remove('active'))}
function capturePrompt(){
 const b=$('captureMouse');b.hidden=touch||mode==='menu'||paused||desktopReady;
}
function focusArena(){canvas.focus({preventScroll:true});}
function freeMouse(){
 clearTimeout(lockTimer);lockPending=false;
 if(touch||mode==='menu'||paused||hadLock)return;
 desktopReady=true;freeLook=true;dragLook=null;canvas.style.cursor='crosshair';capturePrompt();focusArena();
 toast('Mouse look active · press P to capture the cursor');
}
function pointer(){
 if(touch||mode==='menu'||paused||lockPending)return;
 if(document.pointerLockElement===canvas){desktopReady=true;hadLock=true;canvas.style.cursor='none';capturePrompt();return}
 focusArena();
 if(!canvas.requestPointerLock){freeMouse();return}
 lockPending=true;clearTimeout(lockTimer);
 // Older browsers return void, newer ones return a Promise. Either can fail.
 lockTimer=setTimeout(()=>{if(lockPending)freeMouse()},800);
 try{const result=canvas.requestPointerLock();result?.catch?.(()=>{if(lockPending)freeMouse()})}catch{freeMouse()}
}
function enterDesktop(){
 if(touch)return;
 clearTimeout(lockTimer);desktopReady=hadLock=lockPending=freeLook=false;capturePrompt();
 if(navigator.userActivation?.isActive)pointer();
}
function enter(kind,id,code,snap){jumpSeq=0;fireSeq=0;throwSeq=0;slot='rifle';throwHeldAt=0;switchPending=false;mode=kind;score();document.body.classList.remove('menu-mode');selfId=id;roomCode=code;connected=kind==='online';state=null;players.clear();field.reset();paused=false;scoreOpen=false;wasAlive=false;viewPlayer=null;pitch=-.12;resetInput();crouch=false;
 $('lobby').hidden=true;$('classmenu').hidden=true;disposeClassPreview();$('hud').hidden=false;$('scoreboard').hidden=true;$('pausemenu').hidden=true;$('rooms').hidden=true;$('roomtag').textContent=kind==='online'?'MULTIPLAYER':'PRACTICE';$('feed').replaceChildren();$('announcement').hidden=true;audioStart();ambience?.start();applyState(snap,true);previousFrame=performance.now();nextFrame=0;field.engine.runRenderLoop(loop);enterDesktop();}
function ensureField(){if(field)return true;try{field=new Field(canvas);return true}catch(e){console.error(e);status(e.message+' Try a WebGL-capable browser.',true);return false}}
function practice(){forgetSeat();saveName();audioStart();if(socket){socket.onclose=null;socket.close();socket=null}lockRoom(false);if(!ensureField())return;local=new Match('PRACTICE');let p=local.add('you',menuName,false,selectedTeam,selectedClass);const bots=['Miller','Rowan','Hale','Bauer','Voss','Keller','Falk'];for(let i=0;i<bots.length;i++)local.add('bot'+i,bots[i],true,i<3?selectedTeam:1-selectedTeam);enter('practice','you','PRACTICE',local.snapshot())}
function endpoint(){if(SERVER_URL)return SERVER_URL;return location.hostname==='localhost'||location.hostname==='127.0.0.1'? (location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/play':null}
function join(code,create=false){
 forgetSeat();audioStart();if(!ensureField())return;
 status('Connecting to the front…');lockRoom(true);
 connect({type:'join',public:true,resumable:true,create,room:code,name:menuName,team:selectedTeam,classId:selectedClass});
}
let seat=null,retryTimer,deadlineTimer,attempt=0,away=false,recovering=false;
const seatKey='rifleman.seat';
function saveSeat(value){
 seat=value;
 try{if(value)sessionStorage.setItem(seatKey,JSON.stringify(value));else sessionStorage.removeItem(seatKey)}catch{}
}
function forgetSeat(){
 clearTimeout(retryTimer);clearTimeout(deadlineTimer);
 attempt=0;recovering=false;saveSeat(null);
}
function recover(){
 clearTimeout(retryTimer);
 if(!seat||document.hidden||away)return;
 recovering=true;
 if(mode==='online')toast('Reconnecting…');
 else status('Returning to your match…');
 connect({type:'resume',token:seat.token});
}
function retry(){
 if(!seat||away||document.hidden)return;
 recovering=true;
 if(++attempt>75){returnMenu('Connection lost. Check your network and join again.',true);return}
 clearTimeout(retryTimer);
 retryTimer=setTimeout(recover,Math.min(8000,400*2**attempt));
}
function connect(request){
 const restoring=request.type==='resume';
 clearTimeout(deadlineTimer);
 if(socket){socket.onclose=null;socket.close();socket=null}
 let ws;
 try{ws=new WebSocket(endpoint())}catch{if(restoring)retry();else returnMenu('Server address unavailable.',true);return}
 socket=ws;
 deadlineTimer=setTimeout(()=>{
  if(socket!==ws)return;
  socket=null;ws.close();
  if(restoring)retry();else returnMenu('Server did not respond. Try again in a moment.',true);
 },restoring?10000:95000);
 ws.onopen=()=>{if(socket===ws)ws.send(JSON.stringify(request))};
 ws.onmessage=ev=>{
  if(socket!==ws)return;
  let msg;try{msg=JSON.parse(ev.data)}catch{return}
  if(msg.type==='joined'){
   clearTimeout(deadlineTimer);attempt=0;recovering=false;
   saveSeat(msg.token?{token:msg.token,room:msg.room,title:msg.title}:null);
   lockRoom(false);
   if(mode==='online'){
    const facing={yaw,pitch};resetInput();applyState(msg.state,true);
    yaw=facing.yaw;pitch=facing.pitch;
   }else enter('online',msg.id,msg.room,msg.state);
   const p=msg.state.players.find(p=>p.id===msg.id);
   jumpSeq=p.jumpToken||0;fireSeq=p.fireConsumed||0;throwSeq=p.throwConsumed||0;
   previousFrame=performance.now();nextFrame=0;
   resizeGame();
   $('roomtag').textContent=msg.title||'Multiplayer';
   isHost=msg.host===true;updateArmies(msg.state);
   if(document.hidden||away)parkGame();
  }else if(msg.type==='state'&&mode==='online'&&!away&&!recovering)applyState(msg);
  else if(msg.type==='error')returnMenu(msg.message,true);
 };
 ws.onclose=()=>{
  if(socket!==ws)return;
  clearTimeout(deadlineTimer);socket=null;
  if(seat)retry();else returnMenu('Connection ended. Please try again.',true);
 };
}
function returnMenu(message='',error=false){
 if(seat&&socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:'leave'}));
 forgetSeat();if(socket){socket.onclose=null;socket.close();socket=null}mode='menu';silence(field);score();document.body.classList.add('menu-mode');field?.engine.stopRenderLoop(loop);ambience?.stop();connected=false;local=null;selfId=null;paused=false;state=null;players.clear();viewPlayer=null;field?.reset();$('scope').hidden=true;$('classmenu').hidden=true;disposeClassPreview();resetInput();clearTimeout(lockTimer);desktopReady=hadLock=lockPending=freeLook=false;capturePrompt();if(document.pointerLockElement)document.exitPointerLock();$('hud').hidden=true;lockRoom(false);showMenu();status(message,error)}
function applyState(s,first=false){if(!s||!Array.isArray(s.players))return;
 const key=(s.broken||[]).join(',');
 if(first||field.wallKey!==key){
  field.wallKey=key;field.walls=remainingWalls(s.broken||[]);
  for(const [id,pile] of field.piles)pile.setEnabled(!(s.broken||[]).includes(id));
  if(field.mobile&&field.shadow)field.shadow.getShadowMap()?.resetRefreshCounter?.();
 }
 state=s;if(paused)updateArmies(s);lastUpdate=performance.now();let incoming=new Map(s.players.map(p=>[p.id,p]));let p=incoming.get(selfId);if(!p)return;
 if(first){rideToken=p.ride||0;lightToken=p.light||0}
 if(viewPlayer?.car!==p.car){
  aim=fire=crouch=reload=false;slot='rifle';tapUntil=0;switchPending=false;
  if(p.car!=null){resetInput();yaw=p.yaw;pitch=-.19;toast(p.seat===0?'Drive · Steer and reverse with movement controls':'Passenger · Fire with your rifle')}
 }
 if(first||p.alive&&!wasAlive||!viewPlayer){correctionX=correctionZ=simAccum=0;prevX=p.x;prevZ=p.z;prevY=p.y||0;yaw=p.yaw;pitch=-.12;viewPlayer={...p,input:{}};crouch=false;slot='rifle';throwHeldAt=0;switchPending=false;fire=false;tapUntil=0}
 else {
 const {x,z,input,vx,vz,y,vy,jumpToken}=viewPlayer, snap=p.car!=null||viewPlayer.car!=null||p.stunned>s.clock||(p.tripSerial||0)!==(viewPlayer.tripSerial||0)||Math.hypot(p.x-x,p.z-z)>3;
 if(mode==='online'){
   correctionX=snap?0:p.x-x;correctionZ=snap?0:p.z-z;
 }
 Object.assign(viewPlayer,p,{x:snap?p.x:x,z:snap?p.z:z,input,vx:mode==='online'&&!snap&&p.alive?vx:p.vx,vz:mode==='online'&&!snap&&p.alive?vz:p.vz,y:!snap&&p.alive&&(mode==='practice'||jumpToken>=(p.jumpToken||0))?y:p.y,vy:mode==='online'&&!snap&&p.alive&&jumpToken>=(p.jumpToken||0)?vy:p.vy,jumpToken:Math.max(jumpToken||0,p.jumpToken||0)})
 }
 for(let id of players.keys())if(!incoming.has(id))field.remove(id);
 for(let e of s.events||[]){if(e.type==='shot'){field.tracer(e);if(e.id===selfId){const w=equipment(incoming.get(e.id));shotBody(w);if(!ambience?.recording('shot',.95,0,0,w.kind==='compact'?1.08:w.kind==='bolt'?.81:.89))soundShot(.36);lastCombat=performance.now();field.recoil=Math.min(.075,(field.recoil||0)*.45+.051*w.recoil);field.kickAge=0;if(!touch)canvas.style.cursor=hadLock?'none':'crosshair'}else{let d=Math.hypot(e.from[0]-viewPlayer.x,e.from[2]-viewPlayer.z);if(d<55){const pan=(Math.cos(yaw)*(e.from[0]-viewPlayer.x)-Math.sin(yaw)*(e.from[2]-viewPlayer.z))/16,vol=.65*Math.pow(1-d/55,1.7);const w=equipment(incoming.get(e.id));if(!ambience?.recording('shot',vol,pan,0,w.kind==='compact'?1.08:w.kind==='bolt'?.81:.89))soundShot(vol*.55)}}}
 else if(e.type==='throw'){field.throwGesture(e);if(e.id===selfId)ambience?.cue('gear',.32,0,1.1)}
 else if(e.type==='blast'){field.blast(e);const d=Math.hypot(e.x-viewPlayer.x,e.z-viewPlayer.z);if(d<58){const vol=Math.max(.05,1-d/58);if(!ambience?.recording('shot',vol*.8,0,0,.64))soundShot(vol*.28);ambience?.cue('thump',vol*.8,0,.66);if(d<14)field.recoil=.045*(1-d/14);}}
 else if(e.type==='hit'){const victim=incoming.get(e.id)||players.get(e.id);field.hit(e,incoming.get(e.by)||players.get(e.by),victim);if(victim){const d=Math.hypot(victim.x-viewPlayer.x,victim.z-viewPlayer.z);if(!ambience?.cue('thump',.31*Math.max(0,1-d/24),0,.84))impactSound(.15*Math.max(0,1-d/24))}if(e.by===selfId){$('hitmarker').dataset.region=e.region||'chest';$('hitmarker').style.opacity=1;setTimeout(()=>$('hitmarker').style.opacity=0,100);clickSound()}if(e.id===selfId){$('damage').style.opacity=.65;setTimeout(()=>$('damage').style.opacity=0,160)}}
 else if(e.type==='stumble'){if(e.id===selfId){aim=fire=reload=false;tapUntil=throwHeldAt=0;switchPending=false;}
 const victim=incoming.get(e.id);if(victim){const d=Math.hypot(victim.x-viewPlayer.x,victim.z-viewPlayer.z);ambience?.cue('thump',.54*Math.max(0,1-d/22),0,.77);}}
 else if(e.type==='resupply'&&e.id===selfId)toast('Ammunition replenished');
 else if(e.type==='revive'&&(e.id===selfId||e.by===selfId))toast(e.id===selfId?'Back on your feet':'Ally treated');
 else if(e.type==='wound'){
  field.ragdoll(e,incoming.get(e.id)?.team||0);
  if(e.id===selfId)toast('Wounded');
 }else if(e.type==='breach'){
  field.breach(e);
  if(Math.hypot(e.x-viewPlayer.x,e.z-viewPlayer.z)<26)ambience?.recording('shot',.26,0,0,.23);
 }else if(e.type==='crash'){
  const d=Math.hypot(e.x-viewPlayer.x,e.z-viewPlayer.z);
  if(d<28)ambience?.recording('shot',e.strength*.46*(1-d/28),0,0,.34);
 }
 else if(e.type==='impact')field.ragdoll(e,incoming.get(e.id)?.team||0);
 else if(e.type==='down'){let target=incoming.get(e.id)||players.get(e.id),killer=incoming.get(e.by)||players.get(e.by);field.ragdoll(e,target?.team||0);feed(killer?.name||'Soldier',target?.name||'Soldier');}
 else if(e.type==='reload'){/* recorded Foley is synchronized by the actor animation */}
 else if(e.type==='reset'){field.reset();$('feed').replaceChildren();wasAlive=false}
 }
 if(p.wounded||players.get(selfId)?.wounded&&!p.wounded){
  slot='rifle';aim=crouch=fire=reload=switchPending=false;tapUntil=throwHeldAt=0;
 }
 if(switchPending&&(p.throwConsumed||0)>=throwSeq){slot='kit';switchPending=false;}wasAlive=p.alive;players=incoming;field.syncThrowables(s.grenades||[]);
 $('aidHint').hidden=false; $('score0').textContent=s.score[0];$('score1').textContent=s.score[1];$('teamname').textContent=p.team?'EMBER':'ABLE';$('playername').textContent=p.name.toUpperCase()+' · '+classId(p.classId).toUpperCase();updateSlotHUD(p);$('health').textContent=p.hp;$('healthfill').style.width=p.hp+'%';$('hint').textContent=slot==='rifle'&&p.reloadUntil?'RELOADING':'';
 if(!p.alive){$('announcement').hidden=false;$('announceTitle').textContent='DOWN';$('announceSub').textContent=''+Math.max(1,Math.ceil(p.respawnAt-s.clock))+'s'}else $('announcement').hidden=true;
 if(scoreOpen)drawScores();drawMap(p);
}
function feed(a,b){let row=document.createElement('div');row.className='feedline';row.append(document.createTextNode(a+'  ›  '));let x=document.createElement('span');x.textContent=b;row.append(x);$('feed').prepend(row);while($('feed').children.length>4)$('feed').lastElementChild.remove();setTimeout(()=>row.remove(),5500)}
function drawMap(p){let c=$('map').getContext('2d'),w=154,k=1.04,fn=(x,z)=>[77+x*k,77-z*k];c.clearRect(0,0,w,w);c.fillStyle='#202c22d9';c.fillRect(0,0,w,w);c.strokeStyle='#b4b19b3e';c.lineWidth=7;c.beginPath();c.moveTo(77,10);c.lineTo(77,144);c.moveTo(9,77);c.lineTo(145,77);c.stroke();c.fillStyle='#b5b7a36b';for(let o of field.walls){let [x,z]=fn(o.x-o.w/2,o.z+o.d/2);c.fillRect(x,z,Math.max(1,o.w*k),Math.max(1,o.d*k))}for(const j of state.cars||[]){const [u,v]=fn(j.x,j.z);c.fillStyle=j.hp?'#e6e0c3':'#775341';c.fillRect(u-3,v-2,6,4)}
 const depot=depots[p.team],mark=fn(depot.x,depot.z);c.fillStyle='#ffd17a';for(const off of [-4,0,4])c.fillRect(mark[0]+off,mark[1]-4,2,8);
 for(let q of players.values()){if(!q.alive||q.team!==p.team||q.id===p.id)continue;let [x,z]=fn(q.x,q.z);if(q.wounded){c.fillStyle='#ffd18a';c.fillRect(x-5,z-1,10,3);c.fillRect(x-1,z-5,3,10);continue}c.fillStyle='#98b6a0';c.beginPath();c.arc(x,z,2.1,0,Math.PI*2);c.fill()}let [x,z]=fn(p.x,p.z);c.save();c.translate(x,z);c.rotate(yaw);c.fillStyle='#f7ead0';c.beginPath();c.moveTo(0,-6);c.lineTo(4,4);c.lineTo(0,2);c.lineTo(-4,4);c.closePath();c.fill();c.restore()}
function drawScores(){let div=$('scores');div.replaceChildren();let t=document.createElement('table'),head=document.createElement('tr');for(let s of ['CALLSIGN','TEAM','SCORE','DOWN']){let h=document.createElement('th');h.textContent=s;head.append(h)}t.append(head);for(let p of [...players.values()].sort((a,b)=>a.team-b.team||b.kills-a.kills)){let tr=document.createElement('tr');tr.className='t'+p.team;for(let s of [p.name+(p.bot?' [AI]':p.id===selfId?' (YOU)':''),p.team?'EMBER':'ABLE',p.kills,p.deaths]){let td=document.createElement('td');td.textContent=s;tr.append(td)}t.append(tr)}div.append(t)}
function toggleScores(on){if(mode==='menu')return;if(on)clearStick();scoreOpen=on;$('scoreboard').hidden=!on;if(on)drawScores()}
let isHost=false;
function updateArmies(s){
 const panel=$('armies');
 panel.hidden=mode!=='online'||!isHost||!s;
 if(panel.hidden)return;
 for(let team=0;team<2;team++){
  const side=s.players.filter(p=>p.team===team),n=side.filter(p=>p.bot).length;
  const out=$('bots'+team);
  if(out.textContent!==String(n))out.textContent=String(n);
  $('minus'+team).disabled=!n;
  $('plus'+team).disabled=side.length>=6||s.players.length>=12;
 }
}
for(let team=0;team<2;team++)for(const delta of [-1,1]){
 $((delta>0?'plus':'minus')+team).onclick=()=>{
  if(paused&&isHost&&mode==='online'&&socket?.readyState===WebSocket.OPEN)
   socket.send(JSON.stringify({type:'army',team,delta}));
 };
}
function pauseGame(){ambience?.weather(viewPlayer,true);if(mode==='menu')return;paused=true;resetInput();canvas.style.cursor='crosshair';toggleScores(false);clearTimeout(lockTimer);desktopReady=hadLock=lockPending=freeLook=false;capturePrompt();$('pausemenu').hidden=false;updateArmies(state);if(document.pointerLockElement)document.exitPointerLock()}
function resume(){paused=false;$('pausemenu').hidden=true;audioStart();capturePrompt();pointer()}
let tapUntil=0,stickX=0,stickZ=0,lookX=0,lookY=0;function aimDelta(dx,dy){if(paused||mode==='menu')return;let sense=aim?.0018:.0027;if(touch)sense=aim?.0035:.005; if(touch){lookX+=dx*sense;lookY+=dy*sense;return}yaw+=dx*sense;yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));pitch=clamp(pitch-dy*sense,-.76,.72)}
function updateSlotHUD(p){
 if(!p)return;
 const kit=slot==='kit';
 for(const id of ['aim','reload','jump','crouch','fire'])$(id).hidden=!!p.wounded||(kit&&['aim','reload'].includes(id));
 $('slot').disabled=!!p.wounded||p.car!=null;
 if(p.car!=null){$('jump').hidden=true;$('crouch').hidden=true}
 $('hud').classList.toggle('driving',p.seat===0);
 const j=state.cars?.[p.car],next=nearby(state.cars,p);
 $('vehiclePanel').hidden=!p.alive||p.wounded||(!j&&!next)||paused;
 $('ride').textContent=j?(touch?'Exit':'Exit · E'):next?.id?'Board Kübelwagen':'Board Willys';
 $('lights').hidden=p.seat!==0;
 if(j)$('lights').textContent=(j.lights?'Lights off':'Lights on');
 
 if(p.wounded||kit){
  const healing=[...players.values()].find(q=>q.healing===p.id);
  const ally=kit&&patient(p,players.values(),field.walls);
  $('weaponname').textContent=p.wounded?'WOUNDED':'FIELD KIT';
  $('ammo').textContent=p.wounded?'':String(p.kits);
  $('reservewrap').hidden=true;$('throwcharge').hidden=true;
  $('slotlabel').textContent=p.wounded?(healing?'TREATMENT '+Math.floor(healing.progress/3*100)+'%':''):'RIFLE';
  $('fire').textContent=p.progress?Math.ceil(3-p.progress)+'s':'HEAL';
  $('fire').disabled=!p.kits;if(!p.kits)fire=false;
  $('fire').classList.remove('throwing');
  $('aidHint').textContent=p.wounded?'':!p.kits?'Kit used':p.progress?'Treating '+(players.get(p.healing)?.name||'ally')+' · '+Math.floor(p.progress/3*100)+'%':ally?ally.name:'';
  return;
 }
 $('fire').disabled=false;$('aidHint').textContent='';
 const grenade=slot==='grenade',count=p.grenadeCount??0;
 $('weaponname').textContent=grenade?'GRENADE':equipment(p).name.toUpperCase();
 $('ammo').textContent=grenade?String(count):String(p.ammo).padStart(2,'0');$('reservewrap').hidden=grenade;$('reserve').textContent=p.reserve;
 $('slotlabel').textContent=p.car!=null?'PASSENGER':grenade?'KIT ×'+p.kits:'GRENADE ×'+count;
 $('throwcharge').hidden=!grenade;$('fire').textContent=grenade?'THROW':'FIRE';$('fire').classList.toggle('throwing',grenade);
}
function switchSlot(){if(viewPlayer?.car!=null)return;if(mode==='menu'||paused||!viewPlayer?.alive||viewPlayer.wounded||fire)return;if(slot==='grenade'&&throwSeq>(viewPlayer.throwConsumed||0)){switchPending=true;return;}slot=slot==='rifle'?'grenade':slot==='grenade'?'kit':'rifle';throwHeldAt=0;tapUntil=0;desktopTap=false;reload=false;if(slot==='grenade'){aim=false;$('aim').classList.remove('active');}updateSlotHUD(viewPlayer);}
function startTrigger(){
 if(viewPlayer?.seat===0||viewPlayer?.wounded||slot==='kit'&&!viewPlayer?.kits)return;
 if(slot==='kit'){fire=true;return}
 fire=true;
 if(slot==='grenade'){throwHeldAt=performance.now();tapUntil=0;}
 else{fireSeq++;desktopTap=!touch;tapUntil=performance.now()+(equipment(viewPlayer).kind==='compact'?85:260);}
}
function endTrigger(commit=true){
 if(slot==='grenade'){if(fire&&throwHeldAt&&commit&&!paused&&viewPlayer?.alive)throwSeq++;throwHeldAt=0;tapUntil=0;}
 else if(equipment(viewPlayer).kind==='compact')tapUntil=Math.min(tapUntil,performance.now()+40);
 fire=false;
}
let rideToken=0,lightToken=0;
function boardAction(){
 if(paused||!viewPlayer?.alive||viewPlayer.wounded)return;
 const j=state.cars?.[viewPlayer.car];
 if(j&&Math.abs(j.v)>2){toast('Slow down before leaving');return}
 if(j||nearby(state.cars,viewPlayer))rideToken++;
}
$('ride').onclick=boardAction;
$('lights').onclick=()=>{lightToken++};
function currentInput(p){let x=stickX+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),z=stickZ+(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
 if(p.seat===0){aim=fire=crouch=false;return {ride:rideToken,light:lightToken,mx:paused?0:x,mz:paused?0:z,yaw,pitch}}
 if(p.wounded||p.tripLeft>0||slot==='kit')aim=false;
 if(p.wounded||p.tripLeft>0){crouch=reload=fire=sprint=false;tapUntil=0;desktopTap=false}
 const trigger=!paused&&slot==='rifle'&&(fire||desktopTap||performance.now()<tapUntil)
 if(trigger)sprint=false;
 const analog=touch&&!sprint&&Math.hypot(stickX,stickZ)>.0001&&!aim
 const speed=crouch?crouchAnalogSpeed(pace,CROUCH_RUN_SPEED):analogSpeed(pace,SPRINT_SPEED);
 const base=crouch?2.05:4.1,max=crouch?CROUCH_RUN_SPEED:SPRINT_SPEED;
 const autoRun=analog&&speed>base+.01&&z>0&&!trigger;
 if(analog){const ratio=Math.min(1,speed/(autoRun?max:base));x*=ratio;z*=ratio}
 let a=slot==='rifle'&&(trigger||aim)?field.aim(p,yaw,pitch):{yaw,pitch}; // camera-center aim; the server owns all damage and wall tests.
 // Align shooting to the shoulder camera. Movement is still directed by the camera heading.
 return{ride:rideToken,mx:paused?0:clamp(x,-1,1),mz:paused?0:clamp(z,-1,1),heading:yaw,yaw:fire||aim||performance.now()<tapUntil?a.yaw:yaw,pitch:fire||aim||performance.now()<tapUntil?a.pitch:pitch,sprint:!paused&&!trigger&&!fire&&(autoRun||sprint||keys.has('ShiftLeft')||keys.has('ShiftRight')),crouch,aim:aim&&!(equipment(p).scope&&p.reloadUntil),slot,heal:!paused&&slot==='kit'&&fire,throwing:!paused&&slot==='grenade'&&fire,throwToken:throwSeq,fire:trigger,fireToken:fireSeq,reload:!paused&&slot==='rifle'&&reload,jump:paused?0:jumpSeq}}
let previousFrame=0,nextFrame=0,slowFrames=0,qualityAt=0
function loop(){
 const now=performance.now()
 if(document.hidden||away||mode==='menu'||recovering)return
 const idle=paused
 const interval=idle?(paused?250:125):touch?1000/30:0
 if(now+.8<nextFrame&&idle===loop.idle)return
 loop.idle=idle
 nextFrame=now+interval-Math.min(interval*.45,Math.max(0,now-nextFrame))
 const elapsed=now-previousFrame
 const dt=Math.min(.08,elapsed/1000||.016);previousFrame=now
 if(touch&&!idle){
  slowFrames+=((elapsed>43?1:0)-slowFrames)*.04
  if(now>qualityAt&&slowFrames>.28){field.reduceCost();qualityAt=now+5000;slowFrames=0}
 }

 if(paused&&mode==='practice')return
 if(viewPlayer){
 let p=viewPlayer;
 const lookResponse=1-Math.exp(-dt*63)
 pace+=clamp(targetPace-pace,-dt*3.2,dt*2.1)
 stickX=moveX;stickZ=moveZ
 yaw+=lookX*lookResponse; yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw))
 pitch=clamp(pitch-lookY*lookResponse,-.76,.72)
 lookX*=1-lookResponse;lookY*=1-lookResponse

 if(p.alive){let input=currentInput(p);if(input.fire&&p.ammo&&!p.reloadUntil){const rig=field.characters.get(selfId);if(rig)rig.ready=Math.max(rig.ready||0,.4)}if(mode==='practice'&&!paused){local.input(selfId,input);simAccum+=dt;while(simAccum>=1/30){const actor=local.players.get(selfId);prevX=actor.x;prevZ=actor.z;prevY=actor.y||0;local.tick(1/30);desktopTap=false;simAccum-=1/30}
 const actor=local.players.get(selfId),alpha=simAccum*30;
 p.x=prevX+(actor.x-prevX)*alpha;p.z=prevZ+(actor.z-prevZ)*alpha;p.vx=actor.vx;p.vz=actor.vz;p.y=prevY+((actor.y||0)-prevY)*alpha;p.vy=actor.vy;p.jumpToken=actor.jumpToken;p.coverDepth=actor.coverDepth;p.coverRise=actor.coverRise;p.coverLean=actor.coverLean;p.coverLeanActive=actor.coverLeanActive;p.coverNearby=actor.coverNearby;p.coverId=actor.coverId;p.coverNX=actor.coverNX;p.coverNZ=actor.coverNZ;p.tripLeft=actor.tripLeft;p.tripYaw=actor.tripYaw;p.tripSide=actor.tripSide;
if(local.events.length||now-lastSent>80){applyState(local.snapshot());lastSent=now}if(input.reload&&(actor.reloadUntil||actor.ammo===equipment(actor).capacity||actor.reserve===0))reload=false}else if(mode==='online'){if(!paused){p.input={...input,yaw};if(!(p.stunned>state.clock))move(p,dt,field.walls)
 const error=Math.hypot(correctionX,correctionZ),slack=Math.hypot(p.vx||0,p.vz||0)>.12?.38:.025
 if(error>slack){const k=(1-Math.exp(-dt*6))*(error-slack)/error;
 if(!blocked(p.x+correctionX*k,p.z,.36,field.walls))p.x+=correctionX*k;if(!blocked(p.x,p.z+correctionZ*k,.36,field.walls))p.z+=correctionZ*k;correctionX*=1-k;correctionZ*=1-k}}if((now-lastSent>=31||input.heal!==loop.heal||input.fire!==loop.trigger||input.fireToken!==loop.fireToken||input.jump!==loop.jump||input.throwToken!==loop.throwToken||input.slot!==loop.slot||input.throwing!==loop.throwing)&&socket?.readyState===WebSocket.OPEN){loop.heal=input.heal;loop.trigger=input.fire;loop.fireToken=input.fireToken;loop.jump=input.jump;loop.throwToken=input.throwToken;loop.slot=input.slot;loop.throwing=input.throwing;socket.send(JSON.stringify({type:'input',input}));desktopTap=false;lastSent=now;reload=false}}
 const cars=mode==='practice'?local.cars:state.cars;
 motors(field,cars,dt,p,sound,paused);
 if(p.car!=null&&field.motors?.[p.car]){
  const root=field.motors[p.car].root;
  Object.assign(p,carSeat({x:root.position.x,z:root.position.z,yaw:root.rotation.y},p.seat));
  if(p.seat===0)yaw+=angleDiff(root.rotation.y,yaw)*(1-Math.exp(-dt*6));
 }
 field.view({...viewPlayer,slot},yaw,pitch,aim&&!(equipment(p).scope&&p.reloadUntil),dt); }else{motors(field,state.cars,dt,p,sound,paused);field.view(p,yaw,pitch,false,dt);if(mode==='practice'&&!paused){local.tick(dt);if(now-lastSent>45){applyState(local.snapshot());lastSent=now}}else if(mode==='online'&&now-lastSent>100&&socket?.readyState===WebSocket.OPEN){socket.send(JSON.stringify({type:'input',input:{yaw,pitch}}));lastSent=now}}
 // A local animation cue, evaluated at 10 Hz to avoid additional per-frame work.
 // It neither moves the camera nor changes the actual aim/fire inputs.
 if(!p.alive||paused){awareness=false;awarenessAt=0}
 else if(now>=awarenessAt){awareness=opponentInView(p,field.camera.position,yaw,pitch,players.values(),field.walls,awareness);awarenessAt=now+100}
 const visualClock=mode==='practice'?local.clock:(state?.clock||0)+Math.min(.12,Math.max(0,(now-lastUpdate)/1000));
 for(let q of players.values()){if(q.stunned>visualClock)continue;let visual=q.id===selfId?{...viewPlayer,slot,throwCharge:slot==='grenade'&&fire&&throwHeldAt?clamp((now-throwHeldAt)/1150,0,1):0,yaw,pitch,aim,visualReady:awareness,crouch,moving:p.alive&&!paused&&Math.hypot(viewPlayer.vx||0,viewPlayer.vz||0)>.12,sprint:viewPlayer.sprint,visualClock}:{...q,visualClock};if(q.car!=null&&field.motors?.[q.car]){
  const root=field.motors[q.car].root;
  Object.assign(visual,carSeat({x:root.position.x,z:root.position.z,yaw:root.rotation.y},q.seat));
  const body=field.motors[q.car].body;
  visual.y=.12+root.position.y+body.position.y+(q.seat%2?.4:-.4)*body.rotation.z-(q.seat<2?.12:-.86)*body.rotation.x;
  if(q.seat===0)visual.yaw=root.rotation.y;
 }if(touch&&q.id!==selfId&&Math.hypot(q.x-p.x,q.z-p.z)>22){
 const ch=field.characters.get(q.id)
 if(ch&&frame%2){ch.pending=(ch.pending||0)+dt;continue}
 field.pose(visual,dt+(ch?.pending||0),false);if(ch)ch.pending=0
 }else field.pose(visual,dt,q.id===selfId);if(!paused)ambience?.actor(visual,field.characters.get(q.id),p,yaw)}
 ambience?.weather(p,paused);if(frame%60===0)ambience?.prune(players);
 field.stepRags(dt);field.stepEffects(dt);field.stepThrowables(dt);$('coverstate').hidden=true;$('throwcharge').firstElementChild.style.width=(slot==='grenade'&&fire&&throwHeldAt?clamp((now-throwHeldAt)/1150,0,1)*100:0)+'%';const scoped=slot==='rifle'&&!p.tripLeft&&equipment(p).scope&&!p.reloadUntil&&aim&&p.alive&&!paused;
 $('aidHint').hidden=paused||!p.alive; $('scope').hidden=!scoped;const own=field.characters.get(selfId);if(own)own.root.setEnabled(!scoped);$('crosshair').style.opacity=p.alive&&!p.wounded&&!p.tripLeft&&slot!=='kit'&&!paused?(aim?'1':'.45'):'0';$('crosshair').style.transform='translate(-50%,-50%) scale('+ (clamp(gameSpread(p,aim)/.014,.43,2.5)+.37*Math.exp(-Math.max(0,now-lastCombat)/95))+')';
 }
 field.stepWeather?.(now/1000,viewPlayer);field.scene.render();frame++;
}
let selectedClass='rifleman',selectedTeam=0,pendingDeploy=null,preview=null;
function disposeClassPreview(){if(preview){preview.dispose();preview=null}}
function drawClassSelection(){
 for(let i=0;i<2;i++)$('faction'+i).setAttribute('aria-pressed',String(selectedTeam===i));
 $('classchoices').replaceChildren();
 for(const c of CLASSES){const b=document.createElement('button');b.type='button';b.dataset.role=c.id;b.setAttribute('aria-pressed',String(selectedClass===c.id));
 const name=document.createElement('strong'),weapon=document.createElement('small'),desc=document.createElement('span');
 name.textContent=c.name;weapon.textContent=equipment({team:selectedTeam,classId:c.id}).name;desc.className='class-desc';desc.textContent=c.description;b.append(name,weapon);
 b.onclick=()=>{selectedClass=c.id;for(const q of $('classchoices').children)q.setAttribute('aria-pressed',String(q.dataset.role===selectedClass))};$('classchoices').append(b)}
 disposeClassPreview();try{preview=Field.classPreview($('classpreview'),selectedTeam,CLASSES.map(c=>c.id));$('classstatus').textContent=''}catch(e){console.error(e);$('classstatus').textContent='Model preview is unavailable on this browser.'}
}
function chooseClass(fn,required=null){
 pendingDeploy=fn;selectedClass='rifleman';selectedTeam=required??0;
 for(let i=0;i<2;i++){
  const b=$('faction'+i);b.disabled=required!==null&&required!==i;
  b.textContent=(i?'German · Ember':'American · Able');
 }
 $('rooms').hidden=true;$('lobby').hidden=true;$('classmenu').hidden=false;drawClassSelection()}
$('faction0').onclick=()=>{if(selectedTeam!==0){selectedTeam=0;drawClassSelection()}};
$('faction1').onclick=()=>{if(selectedTeam!==1){selectedTeam=1;drawClassSelection()}};
$('classback').onclick=()=>{pendingDeploy=null;disposeClassPreview();$('classmenu').hidden=true;showMenu()};
$('deploy').onclick=()=>{const fn=pendingDeploy;pendingDeploy=null;disposeClassPreview();$('classmenu').hidden=true;showMenu();fn?.()};
$('practice').onclick=()=>chooseClass(practice);
$('browse').onclick=enterLobby;
$('callsign').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&!$('browse').disabled)enterLobby()});
$('create').onclick=()=>chooseClass(()=>join(null,true));
$('refreshRooms').onclick=()=>{status('Refreshing…');refreshRooms()};
$('backRooms').onclick=()=>{browsing=false;showMenu();status('')};
$('pause').onclick=pauseGame;$('resume').onclick=resume;$('leave').onclick=()=>returnMenu();
window.addEventListener('keydown',e=>{
 const command=useGameKey(e,{menu:mode==='menu',paused,ready:touch||desktopReady});
 if(!command)return;
 e.preventDefault();
 if(command==='move'){keys.add(e.code);return}
 if(e.repeat)return;
 if(command==='pause'){if(!paused)pauseGame();else resume();return}
 if(command==='interact')boardAction();
 if(command==='lights'&&viewPlayer?.seat===0)lightToken++;
 if(command==='jump')requestJump();
 if(command==='crouch'&&!viewPlayer?.wounded&&!(viewPlayer?.y>.02)&&!(viewPlayer?.vy>.1)){crouch=!crouch;$('crouch').classList.toggle('active',crouch)}
 if(command==='reload')reload=true;
 if(command==='slot')switchSlot();
 if(command==='scores')toggleScores(true);
 if(command==='capture'&&!touch)pointer();
});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Tab')toggleScores(false)});
function parkGame(){
 away=true;silence(field);score(true);resetInput();toggleScores(false);ambience?.stop();clearTimeout(retryTimer);
 if(seat&&socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:'suspend'}));
}
function foreground(){
 if(document.hidden)return;
 const wasAway=away;away=false;if(wasAway)score();
 previousFrame=performance.now();nextFrame=0;
 resizeGame();
 if(wasAway&&mode!=='menu'){audioStart();ambience?.start()}
 if(wasAway&&seat)recover();else if(browsing)refreshRooms();
}
window.addEventListener('blur',()=>{resetInput();if(mode!=='menu')toggleScores(false);if(!touch&&mode!=='menu'&&!paused)pauseGame()});
document.addEventListener('visibilitychange',()=>document.hidden?parkGame():foreground());
window.addEventListener('pagehide',parkGame);
window.addEventListener('pageshow',foreground);
window.addEventListener('focus',foreground);
window.addEventListener('online',()=>{if(recovering)recover()});
setInterval(()=>{
 if(mode==='online'&&seat&&!recovering&&!document.hidden&&!away&&performance.now()-lastUpdate>7000)recover();
},2000);

$('captureMouse').onclick=()=>{audioStart();pointer()};
canvas.addEventListener('mousedown',e=>{
 if(mode==='menu'||paused||touch||scoreOpen)return;
 if(e.button!==0&&e.button!==2)return;
 e.preventDefault();audioStart();focusArena();
 if(!desktopReady){pointer();return} // capture click never activates an item
 if(mouseButtons.has(e.button))return;
 mouseButtons.add(e.button);
 if(e.button===0)startTrigger();
 if(e.button===2)aim=true;
});
window.addEventListener('mouseup',e=>{
 if(touch||!mouseButtons.has(e.button))return;
 mouseButtons.delete(e.button);
 if(e.button===0)endTrigger(mode!=='menu'&&!paused);
 if(e.button===2)aim=false;
});
canvas.addEventListener('mouseenter',()=>{dragLook=null});
canvas.addEventListener('mouseleave',()=>{if(!hadLock)dragLook=null});
window.addEventListener('mousemove',e=>{
 if(touch||paused||mode==='menu'||!desktopReady||scoreOpen)return;
 if(document.pointerLockElement===canvas){
  if(Number.isFinite(e.movementX)&&Number.isFinite(e.movementY))aimDelta(clamp(e.movementX,-180,180),clamp(e.movementY,-180,180));
 }else if(freeLook&&e.target===canvas){
  if(dragLook)aimDelta(clamp(e.clientX-dragLook.x,-180,180),clamp(e.clientY-dragLook.y,-180,180));
  dragLook={x:e.clientX,y:e.clientY};
 }
});
window.addEventListener('contextmenu',e=>{if(mode!=='menu'&&!paused&&!touch)e.preventDefault()});
document.addEventListener('pointerlockerror',()=>{if(lockPending)freeMouse()});
document.addEventListener('pointerlockchange',()=>{
 clearTimeout(lockTimer);lockPending=false;
 if(document.pointerLockElement===canvas){
  if(mode==='menu'||paused){document.exitPointerLock();return}
  desktopReady=hadLock=true;freeLook=false;dragLook=null;canvas.style.cursor='none';capturePrompt();focusArena();
 }else if(hadLock){
  hadLock=false;desktopReady=false;freeLook=false;canvas.style.cursor='crosshair';resetInput();
  if(mode!=='menu'&&!touch&&!paused)pauseGame();
 }
});
let stick=null,fireId=null,originX=0,originY=0,pace=0,targetPace=0,touchStick=false,touchPointer=null,pendingTouchPointer=null;const joy=$('joystick');
function stickMoveAt(x,y){
 const dx=x-originX,dy=y-originY,r=Math.hypot(dx,dy);
 if(r<=10){moveX=moveZ=targetPace=0;return}
 const u=clamp((r-(r<64?46:68))/14,0,1);
 targetPace=(r<64?0:.5)+.5*u*u*(3-2*u);
 moveX=dx/Math.max(46,r);moveZ=-dy/Math.max(46,r);
}
function clearStick(){stick=null;touchStick=false;touchPointer=null;moveX=moveZ=stickX=stickZ=targetPace=pace=0}
function claimStick(id,x,y,isTouch){clearStick();stick=id;touchStick=isTouch;originX=x;originY=y}
// Native TouchEvent ownership handles Safari edge gestures and cancellation.
// Pointer events remain available for a mouse/pen; the two paths never compete.
function syncTouches(e){
 if(!touchStick)return;
 const t=Array.from(e.touches).find(t=>t.identifier===stick);
 if(!t){clearStick();return}
 if(e.type==='touchmove'){stickMoveAt(t.clientX,t.clientY);if(e.cancelable)e.preventDefault()}
}
window.addEventListener('touchstart',e=>{
 syncTouches(e);
 if(stick!==null||paused||mode==='menu')return;
 const t=Array.from(e.changedTouches).find(t=>joy.contains(t.target));
 if(t){claimStick(t.identifier,t.clientX,t.clientY,true);touchPointer=pendingTouchPointer;pendingTouchPointer=null;if(e.cancelable)e.preventDefault()}
},{capture:true,passive:false});
for(const type of ['touchmove','touchend','touchcancel'])window.addEventListener(type,syncTouches,{capture:true,passive:false});
joy.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'){pendingTouchPointer=e.pointerId;return}if(stick!==null||paused||mode==='menu')return;
 e.preventDefault();claimStick(e.pointerId,e.clientX,e.clientY,false);
 try{joy.setPointerCapture(stick)}catch{}
});
window.addEventListener('pointermove',e=>{if(!touchStick&&e.pointerId===stick)stickMoveAt(e.clientX,e.clientY)},true);
function stickEnd(e){if(touchStick?e.pointerId===touchPointer:e.pointerId===stick)clearStick();if(e.pointerId===pendingTouchPointer)pendingTouchPointer=null}
for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,stickEnd,true);
window.addEventListener('pagehide',resetInput);window.addEventListener('orientationchange',resetInput);
const look=$('lookpad');let lookId=null,lx=0,ly=0;
look.addEventListener('pointerdown',e=>{e.preventDefault();if(lookId!==null||paused||mode==='menu')return;lookId=e.pointerId;lx=e.clientX;ly=e.clientY;look.setPointerCapture(lookId)});
look.addEventListener('pointermove',e=>{if(lookId!==e.pointerId)return;aimDelta(e.clientX-lx,e.clientY-ly);lx=e.clientX;ly=e.clientY});
function lookEnd(e){if(e.pointerId===lookId)lookId=null}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])look.addEventListener(ev,lookEnd);
const fireButton=$('fire');let fx=0,fy=0;
fireButton.addEventListener('pointerdown',e=>{e.preventDefault();if(fireId!==null||paused||mode==='menu')return;fireId=e.pointerId;fx=e.clientX;fy=e.clientY;fireButton.setPointerCapture(fireId);startTrigger();fireButton.classList.add('active');audioStart()});
fireButton.addEventListener('pointermove',e=>{if(fireId!==e.pointerId)return;if(lookId===null)aimDelta(e.clientX-fx,e.clientY-fy);fx=e.clientX;fy=e.clientY});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])fireButton.addEventListener(ev,e=>{if(e.pointerId!==fireId)return;fireId=null;endTrigger(ev==='pointerup');fireButton.classList.remove('active');if(ev!=='pointerup')tapUntil=0});
function action(id,fn){const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();if(paused||mode==='menu')return;fn()});b.addEventListener('click',e=>{if(e.detail===0&&!paused&&mode!=='menu')fn()})}
function requestJump(){if(paused||mode==='menu'||!viewPlayer?.alive||viewPlayer.wounded||viewPlayer.y>.02||viewPlayer.vy>.1)return;crouch=false;$('crouch').classList.remove('active');jumpSeq++}
action('jump',requestJump);action('slot',switchSlot);
action('aim',()=>{aim=!aim;$('aim').classList.toggle('active',aim)});action('crouch',()=>{if(viewPlayer?.wounded||viewPlayer?.y>.02||viewPlayer?.vy>.1)return;crouch=!crouch;$('crouch').classList.toggle('active',crouch)});action('reload',()=>{reload=true;audioStart()});
if(window.BABYLON){$('practice').disabled=$('browse').disabled=false;status('')}else status('The 3D engine could not load. Refresh to try again.',true)

document.body.classList.toggle('touch',touch)
const wide=$('wide'),tip=$('tip'),root=document.documentElement
let layoutFrame,layoutTimer;
function fitViewport(){
 if(document.hidden)return;
 const viewport=window.visualViewport;
 const width=Math.round(viewport?.width||innerWidth),height=Math.round(viewport?.height||innerHeight);
 if(!width||!height)return;
 document.body.style.position='relative';
 for(const el of [root,document.body]){
  el.style.width=width+'px';el.style.height=height+'px';
 }
 if(mode!=='menu')window.scrollTo(0,0);
 field?.engine.resize(true);
}
function resizeGame(){
 const full=document.fullscreenElement||document.webkitFullscreenElement
 wide.textContent=full?'Exit full screen':'Full screen'
 wide.hidden=!!(navigator.standalone||matchMedia('(display-mode: standalone)').matches)||(!touch&&mode!=='menu'&&!paused)
 cancelAnimationFrame(layoutFrame);clearTimeout(layoutTimer);
 layoutFrame=requestAnimationFrame(fitViewport);
 layoutTimer=setTimeout(fitViewport,400)
}
wide.onclick=async()=>{
 try{
 if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
 else {await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);try{await screen.orientation.lock('landscape')}catch{}}
 }catch{if(touch)tip.hidden=false;else toast('Full screen unavailable in this browser')}
 resizeGame()
}
tip.onclick=()=>tip.hidden=true
for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,resizeGame)
window.visualViewport?.addEventListener('resize',resizeGame)
window.addEventListener('resize',resizeGame)
new MutationObserver(resizeGame).observe($('hud'),{attributes:true,attributeFilter:['hidden']})
new MutationObserver(resizeGame).observe($('pausemenu'),{attributes:true,attributeFilter:['hidden']})
resizeGame()
$('minimap').onclick=()=>toggleScores(true)
$('scoreboard').onclick=()=>toggleScores(false)

window.addEventListener('orientationchange',resizeGame);
window.visualViewport?.addEventListener('scroll',resizeGame);
canvas.addEventListener('webglcontextrestored',resizeGame);
try{
 const saved=JSON.parse(sessionStorage.getItem(seatKey));
 if(saved?.token&&window.BABYLON&&ensureField()){
  seat=saved;roomCode=seat.room;
  if(document.hidden)away=true;else recover();
 }
}catch{}
