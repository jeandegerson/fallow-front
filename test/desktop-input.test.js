import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prefersTouch,keyboardCommand,useGameKey} from '../docs/desktop-input.js';
test('touch screens on PCs do not disable primary mouse controls',()=>{
 assert.equal(prefersTouch(true,false),true);
 assert.equal(prefersTouch(false,true),false);
 assert.equal(prefersTouch(true,true),false);
});
test('desktop controls cover movement and actions consistently',()=>{
 for(const k of ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'])assert.equal(keyboardCommand(k),'move');
 for(const [k,v] of Object.entries({Space:'jump',KeyC:'crouch',KeyR:'reload',KeyQ:'slot',Tab:'scores',Escape:'pause',KeyP:'capture'}))assert.equal(keyboardCommand(k),v);
 assert.equal(keyboardCommand('F5'),null);
});
test('paused, unfocused and menu controls do not consume browser shortcuts',()=>{
 const live={menu:false,paused:false,ready:true};
 assert.equal(useGameKey({code:'KeyW'},live),'move');
 assert.equal(useGameKey({code:'KeyW'},{...live,paused:true}),null);
 assert.equal(useGameKey({code:'KeyQ'},{...live,ready:false}),null);
 assert.equal(useGameKey({code:'Escape'},{...live,paused:true}),'pause');
 assert.equal(useGameKey({code:'Tab'},{...live,paused:true}),null);
 assert.equal(useGameKey({code:'KeyW'},{...live,menu:true}),null);
 assert.equal(useGameKey({code:'KeyR',ctrlKey:true},live),null);
 assert.equal(useGameKey({code:'KeyW',metaKey:true},live),null);
 assert.equal(useGameKey({code:'KeyQ',target:{matches:()=>true}},live),null);
});
