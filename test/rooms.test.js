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
  return {ws,wait,join(create,classId){
   const reply=wait(m=>['joined','error'].includes(m.type));
   ws.send(JSON.stringify({type:'join',room:'test',create,classId,team:0}));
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
});
