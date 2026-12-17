'use strict';

const { Cosmo } = require('../lib');

const hookedSockets = new WeakSet();

function enableAutoStatusView(sock) {
  if (!sock || hookedSockets.has(sock) || !sock.ev) return;
  hookedSockets.add(sock);

  sock.ev.on('messages.upsert', async (chatUpdate) => {
    try {
      const messages = chatUpdate?.messages || [];
      for (const m of messages) {
        if (!m || !m.key) continue;
        if (m.key.remoteJid !== 'status@broadcast') continue;
        if (m.key.fromMe) continue;

        const keyWithParticipant = {
          ...m.key,
          participant: m.key.participant || m.participant,
        };

        if (typeof sock.readMessages === 'function') {
          try {
            await sock.readMessages([keyWithParticipant]);
          } catch (_) {}
        }

        if (typeof sock.sendReadReceipt === 'function') {
          try {
            await sock.sendReadReceipt(
              'status@broadcast',
              keyWithParticipant.participant,
              [m.key.id]
            );
          } catch (_) {}
        }
      }
    } catch (_) {}
  });
}

Cosmo({ on: 'ready' }, (sock) => enableAutoStatusView(sock));
