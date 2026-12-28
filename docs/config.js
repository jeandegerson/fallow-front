// Public game endpoint. Local testing uses the same-origin WebSocket server.
export const SERVER_URL = ['localhost','127.0.0.1'].includes(location.hostname) ? '' : 'wss://fallow-front.onrender.com/play';
