# Rifleman at the Front
An original 1944-set, lo-fi third-person multiplayer browser game. Fictional village and factions; no imported game assets.

## Play
GitHub Pages serves the `docs/` directory. A Node WebSocket server hosts private room codes with authoritative movement, shooting, scoring and rounds. Up to 12 players per room. Practice mode runs locally against bots.

## Development
```sh
npm install
npm test
npm start
```
Open http://localhost:8080. For GitHub Pages, set `SERVER_URL` in `docs/config.js` to the deployed secure WebSocket URL (ending in /play). Deploy server.js as a Node web service with npm install and npm start; health endpoint is /health.

Controls: WASD move, mouse look, left mouse fire, right mouse aim, Shift sprint, Space jump, C crouch, R reload, Tab scoreboard, Esc pause/release pointer. Mobile has left movement pad, right swipe look, Aim, Fire, Reload, Jump and Crouch controls.

No persistence or accounts in this prototype. Room codes are not authentication. Free server instances may cold-start and lose room state on restart. Ragdolls are visual physics on clients; the server owns damage and scores.


Build 11 balances fictional avatar hit regions (head 100, helmet 70, chest 42, limb 23 HP) and makes crosshair size reflect virtual spread from movement and aiming. Practice NPCs use a reusable static navigation grid, bounded perception and short-term memories. Decisions are staggered, and all NPC actions go through the same game simulation as human input.

Build 12 adds crouched running at 4.55 game units/s (full joystick or Shift while crouched). CPU navigation uses validated map shelter markers, short shelter pauses, recent perception and bounded transitions back to ordinary movement. Cover selection is staggered and uses existing collision geometry; decorative scenery remains non-colliding.

Build 14 is a visual-only refinement. The original low-running cycle draws artistic reference from [Player Motion's crouch-run preview](https://playermotion.games/animations/stealth-sneaking/crouch-run) and [Animation Mentor's run cycle tutorial](https://www.animationmentor.com/blog/animating-dynamic-run-cycles/). No asset or motion data was copied or downloaded; the game retains its original procedural rig and movement rules.

Build 15 renames the public game while preserving its established URL and multiplayer service. The period-inspired field-office menu is an original low-poly still rendered from `art/menu-room.html` and `art/menu-room.js`, using the project's existing texture functions and fictional village map. Its background is a small WebP; the battlefield renderer starts only on entering a game and stops on returning to the menu. The visual reference is the 2002 Allied Assault briefing-room aesthetic ([reference](https://lutris.net/games/medal-of-honor-allied-assault/)); no graphics, logos, or music from that title are used.

Build 16 adds an automatic low-cover avatar pose on contact with existing scenery during a crouch. Contact is calculated from the shared game map, with gradual release when leaving the prop. The visible avatar and simplified fictional collision profile lower together; no invulnerability, auto-teleportation or changes to cover objects are introduced.

Build 17 adds a pre-deployment class and faction selector, with still previews of the original game models. The selection works in practice and private rooms; room teams remain balanced, so online faction preference may be reassigned. The shared class definitions in `docs/classes.js` determine the six stylised loadouts, simulated ammunition, action cadence and movement. Rifleman and Sniper use individual trigger presses; Assault repeats while its action control is held. Scope rendering uses the existing camera and a CSS optical mask, not a second scene/render pass. Cover raises and lowers the same avatar profile smoothly when aiming, without moving its world-space position. All classes retain identical avatar vulnerability. AI uses the same game rules and a mixed class distribution.

The models and animations are original low-poly artistic approximations, not engineering reconstructions. The existing licensed recordings are reused with class-dependent playback and timed equipment Foley; these are not six separately authenticated historical recordings. Game balance is provisional. Tests cover all six combinations, server-side spawn/reload/respawn and input handling, adapted cover posture, and existing systems. Physical iPhone/iPad thermal testing remains to be done.

Build 18 adds an aimed side-bend animation for the fictional avatar near existing cover geometry. Sideways input becomes a locally articulated pose while crouched and explicitly aiming; releasing sideways input straightens the torso, and ordinary forward/back movement or leaving cover restores normal walking. Shared pose offsets keep the simplified avatar volumes and viewpoint in sync while feet remain planted. The Assault class has a quicker repeating game action and release stops the repeat. These are fictional gameplay adjustments, not real-world equipment specifications.

Build 19 is a visual-only pass inspired by the player's three screenshots of a weathered European village: cool evening haze, warm lanterns and windows, dark timber and plaster upper storeys, varied roof tiles, worn earth and stone gutters, aged masonry, and cutout broadleaf crowns. The original map, colliders, controls, NPC gameplay and multiplayer simulation are unchanged. All facade additions are visual and above or flush with existing architecture; the light washes are small baked textures merged into the static scenery, not real-time point lights. Both the original and revised game were rendered at identical camera locations in phone-sized browser tests; physical-device frame rate and temperature are not measured.

Build 20 refines original infantry anatomy using the user-requested visual references from [Medal of Honor: Allied Assault](https://www.pistik.net/games/pilt/2212/medal-of-honor-allied-assault-pc) and [Battlefield 1942's screenshot gallery](https://www.aspyr.de/bf1942/screenshots.php). New shared low-poly face geometry and three small painted face textures, narrower helmets, tailored torso and sleeves, slimmer carried kit and longer-looking legs replace the previous bulky silhouette. No existing game model, texture or animation was imported. The viewpoint now smoothly mirrors its shoulder offset during the avatar's left cover lean, so the left and right views behave symmetrically. Sandbag scenery has four rows and a matched 1.10 game-unit collider, reducing the amount of crouch compression needed. Existing collision behavior is retained for other scenery. Verified both mobile lean directions, rooted feet, new stack height and the visible helmet remaining below the non-aimed stack; all regression tests passed.

Build 21 makes cover recognition more forgiving and adds a discreet "COVER" cue before aiming. The same lateral pose input works with slight diagonal joystick drift, while deliberate forward/back motion still disengages. A mobile tap on the ammunition plaque (or Q on desktop) switches rifle and grenade slots. All classes receive two fictional throwable items per life; a hold/release action uses a shared server-owned charge and scripted game-space arc. The game server owns inventory consumption, projectile state, HP changes and scoring; repeated release tokens cannot grant extra actions. Nearby avatars can be eliminated by the virtual blast; distant/obstructed figures are not automatically affected. Friendly fire remains disabled except for the thrower's own avatar. The cosmetic explosion uses capped dust/smoke, sound variations, and existing ragdoll joints with occasional detached clothed limb meshes, without anatomical gore assets. CPU characters continue using their existing weapon behavior. All values describe gameplay only.
