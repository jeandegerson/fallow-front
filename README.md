# Fallow Front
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

Controls: WASD move, mouse look, left mouse fire, right mouse aim, Shift sprint, C crouch, R reload, Tab scoreboard, Esc pause/release pointer. Mobile has left movement pad, right swipe look, Aim, Fire, Reload and Crouch controls.

No persistence or accounts in this prototype. Room codes are not authentication. Free server instances may cold-start and lose room state on restart. Ragdolls are visual physics on clients; the server owns damage and scores.
