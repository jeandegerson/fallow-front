// Input-device and keyboard policy, independently testable without WebGL.
export function prefersTouch(primaryCoarse,primaryHover){
 // A touchscreen laptop with a mouse is a desktop, not a phone.
 return !!primaryCoarse&&!primaryHover;
}
const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
const commands=Object.freeze({Space:'jump',KeyC:'crouch',KeyR:'reload',KeyQ:'slot',KeyE:'interact',KeyL:'lights',KeyP:'capture',Tab:'scores',Escape:'pause'});
export function keyboardCommand(code){return movement.has(code)?'move':commands[code]||null}
export function useGameKey(event,{menu,paused,ready}){
 if(menu||event.isComposing||event.metaKey||event.altKey)return null;
 const command=keyboardCommand(event.code);
 if(command==='pause')return command;
 if(paused||!ready||event.target?.matches?.('input,textarea,select,[contenteditable=true]'))return null;
 if(event.ctrlKey)return null;
 return command;
}
