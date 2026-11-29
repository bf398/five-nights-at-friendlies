// The same room API the Claude artifact provides, served by the local dev
// server (see vite.config.js), so party mode also works on `npm run dev`.
function makeLocalRoom(hot) {
  return {
    async join(name) {
      const me = Math.random().toString(36).slice(2, 10);
      let mine = {};
      let snap = Object.freeze([{ peer: me, sameTab: true, isMe: true, presence: {} }]);
      const handlers = [];
      const send = () => hot.send('ss:presence', { room: name, peer: me, presence: mine });
      hot.on('ss:peers', (d) => {
        if (!d || d.room !== name) return;
        const list = d.peers.map((p) => ({ peer: p.peer, presence: Object.freeze(p.presence || {}), sameTab: p.peer === me, isMe: p.peer === me }));
        if (!list.some((p) => p.sameTab)) list.push({ peer: me, sameTab: true, isMe: true, presence: Object.freeze({ ...mine }) });
        snap = Object.freeze(list);
        handlers.forEach((h) => h({ peers: snap }));
      });
      const beat = setInterval(send, 2000);
      addEventListener('beforeunload', () => hot.send('ss:leave', { room: name, peer: me }));
      send();
      return {
        name,
        peers: () => snap,
        onPeers: (h) => { handlers.push(h); setTimeout(() => h({ peers: snap })); return () => {}; },
        async presence(patch) {
          for (const k of Object.keys(patch)) {
            if (patch[k] === null) delete mine[k]; else mine[k] = patch[k];
          }
          // show my own change straight away
          snap = Object.freeze(snap.map((p) => (p.sameTab ? { ...p, presence: Object.freeze({ ...mine }) } : p)));
          send();
        },
        async leave() { clearInterval(beat); hot.send('ss:leave', { room: name, peer: me }); },
        connected: () => true,
      };
    },
  };
}

export const localRoom = import.meta.hot ? makeLocalRoom(import.meta.hot) : null;
