import { defineConfig } from 'vite';

// Party mode on a local network: a tiny "room" relay that rides on Vite's
// own dev-server websocket. Each browser shares one presence object per
// room; the server keeps the latest one and sends everyone the full list.
function snuggleRooms() {
  return {
    name: 'snuggle-rooms',
    configureServer(server) {
      const rooms = new Map(); // room -> Map(peer -> { presence, seen })
      const broadcast = (room) => {
        const peers = [...(rooms.get(room) || new Map())].map(([peer, v]) => ({ peer, presence: v.presence }));
        server.ws.send('ss:peers', { room, peers });
      };
      server.ws.on('ss:presence', (d) => {
        if (!d || typeof d.room !== 'string' || typeof d.peer !== 'string') return;
        if (!rooms.has(d.room)) rooms.set(d.room, new Map());
        rooms.get(d.room).set(d.peer, { presence: d.presence || {}, seen: Date.now() });
        broadcast(d.room);
      });
      server.ws.on('ss:leave', (d) => {
        if (d && rooms.get(d.room)?.delete(d.peer)) broadcast(d.room);
      });
      // browsers send a heartbeat every 2 s; drop ones that went quiet
      setInterval(() => {
        for (const [room, peers] of rooms) {
          let changed = false;
          for (const [peer, v] of peers) if (Date.now() - v.seen > 7000) { peers.delete(peer); changed = true; }
          if (changed) broadcast(room);
        }
      }, 2000);
    },
  };
}

export default defineConfig({ plugins: [snuggleRooms()] });
