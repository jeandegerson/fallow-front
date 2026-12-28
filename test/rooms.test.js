import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import WebSocket from 'ws';
test('private rooms, shared state, brief inputs and disconnects',{timeout:8000},async t=>{
 const port=18000+process.pid%20000;
 const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:port}});
 t.after(()=>server.kill());
 await once(server.stdout,'data');
 async function client(){
  const ws=new WebSocket('ws://127.0.0.1:'+port+'/play');
  t.after(()=>ws.terminate());
  const wait=check=>new Promise(resolve=>{
   function receive(raw){const m=JSON.parse(raw);if(check(m)){ws.off('message',receive);resolve(m)}}
   ws.on('message',receive);
  });
  await wait(m=>m.type==='hello');
  return {ws,wait,join(create,classId,resumable=false){
   const reply=wait(m=>['joined','error'].includes(m.type));
   ws.send(JSON.stringify({type:'join',resumable,room:'test',create,classId,team:0}));
   return reply;
  },input(input){ws.send(JSON.stringify({type:'input',input}))}};
 }
 const a=await client(),b=await client();
 assert.equal((await b.join(false)).type,'error');
 const host=await a.join(true,'assault');
 assert.equal(host.room,'TEST');
 assert.equal((await b.join(true)).type,'error');
 const guest=await b.join(false,'sniper');
 assert.equal(guest.team,1);
 assert.deepEqual(guest.state.players.map(p=>p.classId),['assault','sniper']);
 assert.deepEqual(guest.state.cars,[]);
 a.input({ride:1});
 assert.deepEqual((await b.wait(m=>m.type==="state")).cars,[]);
 const seen=b.wait(m=>m.players?.some(p=>p.id===host.id&&p.ammo===19));
 a.input({fire:true,fireToken:1});a.input({});
 await seen;
 await new Promise(resolve=>setTimeout(resolve,240));
 assert.equal((await b.wait(m=>m.type==="state")).players[0].ammo,19);
 a.input({reload:true});a.input({});
 await b.wait(m=>m.players?.some(p=>p.id===host.id&&p.reloadUntil));
 const start=guest.state.players[1];
 b.input({mx:1});
 await a.wait(m=>m.players?.some(p=>p.id===guest.id&&Math.hypot(p.x-start.x,p.z-start.z)>.01));
 b.ws.close();
 await a.wait(m=>m.players?.length===1);
 a.ws.close();await once(a.ws,'close');
 assert.equal((await (await client()).join(false)).type,'error');
 const owner=await client(), seat=await owner.join(true,'sniper',true);
 assert.ok(seat.token);
 assert.ok(!JSON.stringify(seat.state).includes(seat.token));
 owner.ws.send(JSON.stringify({type:'suspend'}));
 await new Promise(resolve=>setTimeout(resolve,400));
 const next=await client();
 next.ws.send(JSON.stringify({type:'resume',token:seat.token}));
 const resumed=await next.wait(m=>m.type==='joined');
 assert.equal(resumed.id,seat.id);assert.equal(resumed.host,true);
 assert.equal(resumed.state.players.length,1);
 assert.ok(resumed.state.clock-seat.state.clock<.2);
 assert.equal(resumed.state.players[0].classId,'sniper');
 next.ws.terminate();await once(next.ws,'close');
 const guest2=await client(),joined=await guest2.join(false,'assault');
 assert.equal(joined.state.players.length,2);
 const back=await client();
 back.ws.send(JSON.stringify({type:'resume',token:seat.token}));
 assert.equal((await back.wait(m=>m.type==='joined')).id,seat.id);
 back.ws.send(JSON.stringify({type:'leave'}));
 await guest2.wait(m=>m.players?.length===1);
 back.ws.send(JSON.stringify({type:'resume',token:seat.token}));
 await back.wait(m=>m.type==='error');
});

test('public lobby requires names, lists matches and admits players without approval',{timeout:10000},async t=>{
 const port=38000+process.pid%10000;
 const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:port}});
 t.after(()=>server.kill());
 await once(server.stdout,'data');
 const list=async()=>{const response=await fetch('http://localhost:'+port+'/rooms');assert.equal(response.headers.get('access-control-allow-origin'),'*');return response.json()};
 async function deploy(name,room,team=0){
  const ws=new WebSocket('ws://localhost:'+port+'/play');
  t.after(()=>ws.terminate());
  await once(ws,'message');
  ws.send(JSON.stringify({type:'join',public:true,create:!room,room,name,team,resumable:true}));
  return {ws,msg:JSON.parse((await once(ws,'message'))[0])};
 }
 assert.equal((await deploy(' ')).msg.type,'error');
 assert.deepEqual(await list(),[]);
 const owner=await deploy('Arthur'),[r]=await list();
 assert.deepEqual(r,{requiredTeam:1-owner.msg.team,title:'Arthur’s room',id:owner.msg.room,online:1,seats:1,capacity:12});
 const guest=await deploy('Léa',r.id);
 assert.equal(guest.msg.state.players[1].name,'Léa');
 assert.notEqual(guest.msg.team,owner.msg.team);
 assert.equal((await list())[0].requiredTeam,null);
 assert.equal((await list())[0].online,2);
 assert.equal(owner.msg.host,true);assert.equal(guest.msg.host,false);
 const army=(client,team,delta)=>client.ws.send(JSON.stringify({type:'army',team,delta}));
 const watch=async(client,predicate)=>{
  for(;;){
   const s=JSON.parse((await once(client.ws,'message'))[0]);
   if(s.type==='state'&&predicate(s))return s;
  }
 };
 army(guest,0,1);
 await watch(guest,()=>true);
 assert.equal((await list())[0].seats,2);
 army(owner,0,1);army(owner,1,1);
 const snap=await watch(guest,s=>s.players.length===4);
 assert.deepEqual(snap.players.filter(p=>p.bot).map(p=>p.team),[0,1]);
 for(let i=0;i<8;i++)army(owner,0,1);
 await watch(owner,s=>s.players.length===8);
 assert.equal((await list())[0].requiredTeam,1);
 for(let i=0;i<7;i++)army(owner,0,-1);
 army(owner,1,-1);
 const remaining=await watch(guest,s=>s.players.length===2);
 assert.ok(remaining.players.every(p=>!p.bot));
 const seats=[owner,guest];
 seats.push(...await Promise.all(Array.from({length:10},(_,n)=>deploy('Player '+n,r.id))));
 assert.equal((await list())[0].seats,12);
 assert.equal(seats.filter(s=>s.msg.team===0).length,6);
 assert.equal((await deploy('Overflow',r.id)).msg.type,'error');
 await Promise.all(seats.map(async({ws})=>{
  ws.send(JSON.stringify({type:'leave'}));ws.close();await once(ws,'close');
 }));
 assert.deepEqual(await list(),[]);
 const solo=await deploy('Solo');
 army(solo,1,1);await watch(solo,s=>s.players.length===2);
 solo.ws.send(JSON.stringify({type:'leave'}));solo.ws.close();await once(solo.ws,'close');
 assert.equal((await deploy('Late',r.id)).msg.type,'error');
 assert.deepEqual(await list(),[]);
});
