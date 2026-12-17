'use strict';

const { Cosmo } = require('../lib');

const hookedSockets = new WeakSet();
const STATUS_LIKE_EMOJI = process.env.RFK_STATUS_EMOJI || '❤️';

async function markStatusSeenAndLike(sock, m) {
  if (!m || !m.key) return;
  if (m.key.remoteJid !== 'status@broadcast') return;
  if (m.key.fromMe) return;

  const participant = m.key.participant || m.participant;
  if (!participant) return;

  const keyWithParticipant = {
    ...m.key,
    remoteJid: 'status@broadcast',
    participant,
  };

  // 1. Mark status as viewed (multiple methods for compatibility)
  if (typeof sock.readMessages === 'function') {
    try {
      await sock.readMessages([keyWithParticipant]);
    } catch (_) {}
  }

  if (typeof sock.sendReadReceipt === 'function') {
    try {
      await sock.sendReadReceipt('status@broadcast', participant, [m.key.id]);
    } catch (_) {}
  }

  if (typeof sock.sendMessage === 'function') {
    try {
      await sock.sendMessage(
        'status@broadcast',
        { react: { key: keyWithParticipant, text: '' } },
        { statusJidList: [participant] }
      );
    } catch (_) {}

    // 2. Like / React on the status
    try {
      await sock.sendMessage(
        'status@broadcast',
        {
          react: {
            key: keyWithParticipant,
            text: STATUS_LIKE_EMOJI,
          },
        },
        { statusJidList: [participant] }
      );
    } catch (_) {}
  }
}

function enableAutoStatusViewAndLike(sock) {
  if (!sock || hookedSockets.has(sock) || !sock.ev) return;
  hookedSockets.add(sock);

  sock.ev.on('messages.upsert', async (chatUpdate) => {
    try {
      const messages = chatUpdate?.messages || [];
      for (const m of messages) {
        await markStatusSeenAndLike(sock, m);
      }
    } catch (_) {}
  });
}

Cosmo({ on: 'ready' }, (sock) => enableAutoStatusViewAndLike(sock));
