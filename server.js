import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {WebSocketServer,WebSocket} from 'ws';
import {Match} from './docs/sim.js';
const rooms=new Map(),clients=new Map(),root=resolve('docs'),MAX_ROOMS=16,MAX_PLAYERS=12;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.mp3':'audio/mpeg','.md':'text/plain; charset=utf-8'};
// Include reserved seats so returning players cannot overload one faction.
function smallerArmy(room){
 const counts=[0,0];
 for(const p of room.players.values())counts[p.team]++;
 return counts[0]===counts[1]?null:counts[0]<counts[1]?0:1;
}
const server=http.createServer(async(req,res)=>{
 let path;try{path=new URL(req.url,'http://localhost').pathname}catch{res.writeHead(400).end();return}
 if(path==='/rooms'){
  const active=new Map();
  for(const c of clients.values())if(c.room&&!c.until)active.set(c.room,(active.get(c.room)||0)+1);
  const list=[];
  for(const room of rooms.values())if(room.title)list.push({
   id:room.code,requiredTeam:smallerArmy(room),title:room.title,online:active.get(room)||0,seats:room.players.size,capacity:MAX_PLAYERS
  });
  res.writeHead(200,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}).end(JSON.stringify(list));return;
 }
 if(path==='/health'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ok:true,rooms:rooms.size,players:clients.size,build:35}));return}
 const name=path==='/'?'index.html':path.slice(1);
 if(!/^[a-zA-Z0-9_.-]+$/.test(name)){res.writeHead(404).end();return}
 try{let b=await readFile(resolve(root,name));res.writeHead(200,{'Content-Type':types[extname(name)]||'application/octet-stream','X-Content-Type-Options':'nosniff'}).end(b)}catch{res.writeHead(404).end('Not found')}
});
const wss=new WebSocketServer({server,path:'/play',maxPayload:2048,perMessageDeflate:false});
const send=(ws,d)=>{if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<65536)ws.send(JSON.stringify(d))};
// Only clients that understand resumption reserve a seat on transport loss.
const sessions=new Map(), grace=600000;
function park(c){
 if(!c.room||!c.token||c.until)return;
 c.room.unseat(c.id);c.until=Date.now()+grace;
 c.pending=null;c.releaseFire=false;
 const p=c.room.players.get(c.id);
 if(p)p.input={yaw:p.yaw,pitch:p.pitch};
}
function discard(c){
 sessions.delete(c.token);
 c.room.remove(c.id);
 if(![...c.room.players.values()].some(p=>!p.bot))rooms.delete(c.room.code);
 c.room=null;c.token=null;c.until=0;
}
function leave(ws){let c=clients.get(ws);if(!c)return;if(c.room)discard(c)}
wss.on('connection',ws=>{
 if(clients.size>=MAX_ROOMS*MAX_PLAYERS){ws.close(1013);return}
 const c={id:randomUUID(),room:null,last:Date.now(),count:0,window:Date.now(),alive:true};clients.set(ws,c);
 send(ws,{type:'hello',id:c.id});ws.on('pong',()=>c.alive=true);
 ws.on('message',raw=>{
 let now=Date.now();if(now-c.window>1000){c.count=0;c.window=now}if(++c.count>80){ws.close(1008,'Rate limit');return}
 let m;try{m=JSON.parse(raw.toString())}catch{return}if(!m||typeof m!=='object')return;
 if(m.type==='suspend'){park(c);return}
 if(m.type==='resume'){
  const saved=sessions.get(m.token);
  if(!saved||(c.room&&saved!==c)||(saved.until&&saved.until<=now)){
   send(ws,{type:'error',message:'Your reserved place expired. Join again or host a new game.'});return;
  }
  if(saved!==c){
   c.id=saved.id;c.room=saved.room;c.token=saved.token;
   saved.room=null;saved.token=null;
   saved.ws?.close(1000,'Resumed elsewhere');
  }
  c.until=0;c.ws=ws;c.last=now;sessions.set(c.token,c);
  const p=c.room.players.get(c.id);
  send(ws,{type:'joined',host:c.room.owner===c.id,id:c.id,room:c.room.code,title:c.room.title,team:p.team,token:c.token,state:c.room.snapshot(false)});
  return;
 }
 if(m.type==='join'){
  if(c.room)return;
  let name=String(m.name||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,20);
  const listed=m.public===true;
  if(listed&&!name){send(ws,{type:'error',message:'Enter a nickname first.'});return}
  name||='Rifleman';
  let code=String(m.room||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
  if(listed&&m.create===true){
   do{code=randomUUID().slice(0,8).toUpperCase()}while(rooms.has(code));
  }
  if(!/^[A-Z0-9]{4,8}$/.test(code)){send(ws,{type:'error',message:'Invalid room.'});return}
  let room=rooms.get(code);
  if((!room&&(listed||m.create===false)&&m.create!==true)||(room&&listed&&!room.title)){
   send(ws,{type:'error',message:'This room has closed. Choose another room.'});return
  }
  if(room&&m.create===true){send(ws,{type:'error',message:'Room already exists.'});return}
  if(!room){
   if(rooms.size>=MAX_ROOMS){send(ws,{type:'error',message:'Server is full.'});return}
   room=new Match(code);room.owner=c.id;
   if(listed){
    const titles=new Set([...rooms.values()].map(r=>r.title));
    const base=name+'’s room';room.title=base;
    for(let i=2;titles.has(room.title);i++)room.title=base+' ('+i+')';
   }
   rooms.set(code,room);
  }
  if(room.players.size>=MAX_PLAYERS){send(ws,{type:'error',message:'This room is full.'});return}
  // Resolve at admission, even if the lobby preview was stale.
  const team=smallerArmy(room)??(m.team===0||m.team===1?m.team:null);
  let p=room.add(c.id,name,false,team,m.classId);c.room=room;c.last=now;
  if(m.resumable===true){c.token=randomUUID();c.ws=ws;sessions.set(c.token,c)}
  send(ws,{type:'joined',host:c.room.owner===c.id,token:c.token,id:c.id,room:code,title:room.title,team:p.team,state:room.snapshot(false)});
 }else if(m.type==='army'){
  const room=c.room;
  if(!room||c.until||room.owner!==c.id||![0,1].includes(m.team))return;
  const side=[...room.players.values()].filter(p=>p.team===m.team);
  if(m.delta===1&&side.length<MAX_PLAYERS/2&&room.players.size<MAX_PLAYERS){
   const names=m.team?['Bauer','Voss','Keller','Falk','Weber','Klein']:['Miller','Rowan','Hale','Lewis','Cole','Webb'];
   const name=names.find(n=>!side.some(p=>p.name===n));
   room.add(randomUUID(),name,true,m.team);
  }else if(m.delta===-1){
   const bot=side.reverse().find(p=>p.bot);
   if(bot)room.remove(bot.id);
  }
 }else if(m.type==='input'&&c.room&&!c.until){// Keep brief button presses until the next simulation step, even if a release arrives first.
  const previous=c.pending;if(m.input?.fire)c.releaseFire=false;
  c.room.input(c.id,m.input);
  const input=c.room.players.get(c.id)?.input;
  if(input){
   if(previous?.reload)input.reload=true;
   if(previous?.fire&&!input.fire){input.fire=true;input.fireToken=previous.fireToken;c.releaseFire=true}
   c.pending=input;
  }
  c.last=now}else if(m.type==='leave'){leave(ws)}
 });
 ws.on('close',()=>{if(c.room&&c.token){park(c);c.ws=null}else leave(ws);clients.delete(ws)});ws.on('error',()=>{});
});
let ticks=0,last=performance.now();let loop=setInterval(()=>{
 let now=performance.now(),dt=Math.min(.065,(now-last)/1000);last=now;
 for(let c of clients.values())if(c.room&&Date.now()-c.last>500){let p=c.room.players.get(c.id);if(p)p.input={yaw:p.yaw,pitch:p.pitch}}
 const active=new Set();
 for(const c of clients.values())if(c.room&&!c.until)active.add(c.room);
 for(const room of active){room.tick(dt);if(ticks%2===0||room.events.length){let snap=room.snapshot();for(let [ws,c] of clients)if(c.room===room&&!c.until)send(ws,snap)}}ticks++;
 for(const c of clients.values()){if(c.releaseFire&&c.pending)c.pending.fire=false;c.releaseFire=false;c.pending=null}
},33);
const expiry=setInterval(()=>{for(const c of sessions.values())if(c.until&&Date.now()>=c.until){discard(c);c.ws?.close(1000,'Expired')}},1000);
let heartbeat=setInterval(()=>{for(let[ws,c]of clients){if(!c.alive){ws.terminate();continue}c.alive=false;ws.ping()}},30000);
server.listen(Number(process.env.PORT||8080),'0.0.0.0',()=>console.log('Rifleman at the Front listening'));
function shutdown(){clearInterval(expiry);clearInterval(loop);clearInterval(heartbeat);wss.close();server.close();for(let ws of clients.keys())ws.close(1001,'Restarting')}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
