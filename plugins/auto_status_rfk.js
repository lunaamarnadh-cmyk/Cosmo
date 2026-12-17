'use strict';

const { Cosmo } = require('../lib');

const hookedSockets = new WeakSet();

function enableAutoStatusView(sock) {
  if (!sock || hookedSockets.has(sock) || !sock.ev || typeof sock.readMessages !== 'function') return;
  hookedSockets.add(sock);

  sock.ev.on('messages.upsert', async (chatUpdate) => {
    try {
      const messages = chatUpdate?.messages || [];
      for (const m of messages) {
        if (!m || !m.key) continue;
        if (m.key.remoteJid !== 'status@broadcast') continue;
        if (m.key.fromMe) continue;

        await sock.readMessages([m.key]);
      }
    } catch (_) {}
  });
}

Cosmo({ on: 'ready' }, (sock) => enableAutoStatusView(sock));
