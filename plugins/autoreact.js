'use strict';

const fs = require('fs');
const path = require('path');
const { Cosmo } = require('../lib');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STATE_FILE = path.join(DATA_DIR, 'autoreact.json');

const EMOJIS = ['❤️', '🔥', '✨', '⚡', '😍', '👍', '🎉', '💫', '💯', '😎'];
const reactedIds = new Set();
const attachedSockets = new WeakSet();

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    }
  } catch (_) {}
  return { enabled: true };
}

function saveState(state) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (_) {}
}

function attachAutoReact(sock) {
  if (!sock || !sock.ev || attachedSockets.has(sock)) return;
  attachedSockets.add(sock);

  sock.ev.on('messages.upsert', async ({ messages }) => {
    try {
      const state = loadState();
      if (!state.enabled || !Array.isArray(messages)) return;

      for (const msg of messages) {
        if (!msg || !msg.key || !msg.message) continue;
        const jid = msg.key.remoteJid;
        if (!jid || jid === 'status@broadcast') continue;

        const msgId = msg.key.id;
        if (!msgId || reactedIds.has(msgId)) continue;

        // Unwrap ephemeral/viewOnce containers if present
        const m =
          msg.message.ephemeralMessage?.message ||
          msg.message.viewOnceMessage?.message ||
          msg.message.viewOnceMessageV2?.message ||
          msg.message;

        // Ignore reaction messages themselves or system protocol messages
        if (m.reactionMessage || m.protocolMessage) continue;

        const textBody = m.conversation || m.extendedTextMessage?.text || '';
        // Skip bot's own status/command boxes
        if (textBody.includes('RFK BOT') || textBody.includes('COSMO IS STARTED')) continue;

        // Check if it's any valid message (text, voice/audio, image, video, sticker, document)
        const hasValidContent = Boolean(
          textBody ||
          m.audioMessage ||
          m.imageMessage ||
          m.videoMessage ||
          m.stickerMessage ||
          m.documentMessage
        );
        if (!hasValidContent) continue;

        reactedIds.add(msgId);
        if (reactedIds.size > 500) {
          const first = reactedIds.values().next().value;
          reactedIds.delete(first);
        }

        const randomEmoji = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
        await sock.sendMessage(jid, {
          react: {
            text: randomEmoji,
            key: msg.key,
          },
        });
      }
    } catch (_) {}
  });
}

Cosmo({ on: 'ready' }, (sock) => attachAutoReact(sock));

Cosmo({
  pattern: 'rfkreact ?(.*)',
  alias: ['ar', 'reactall'],
  fromMe: true,
  desc: () => 'Turn RFK Auto Reaction ON or OFF (All messages including Voice)',
  type: 'owner',
}, async (ctx) => {
  const { sock, msg, jid } = ctx;
  attachAutoReact(sock);

  const fullText = String(
    ctx.match ||
    ctx.body ||
    ctx.text ||
    msg?.message?.conversation ||
    msg?.message?.extendedTextMessage?.text ||
    ''
  ).trim().toLowerCase();

  const state = loadState();

  if (/\bon\b|\benable\b|\btrue\b/.test(fullText)) {
    state.enabled = true;
    saveState(state);
    return await sock.sendMessage(
      jid,
      { text: '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ✅ *Auto Reaction (All Messages):* _ON_\n╰━━━━━━━━━━━━━━━━━━╯' },
      { quoted: msg }
    );
  }

  if (/\boff\b|\bdisable\b|\bfalse\b/.test(fullText)) {
    state.enabled = false;
    saveState(state);
    return await sock.sendMessage(
      jid,
      { text: '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ *Auto Reaction:* _OFF_\n╰━━━━━━━━━━━━━━━━━━╯' },
      { quoted: msg }
    );
  }

  const statusText = state.enabled ? 'ON ✅' : 'OFF ❌';
  return await sock.sendMessage(
    jid,
    {
      text: `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ⚡ *Auto Reaction (All Messages):* _${statusText}_\n┃ 📌 *Usage:*\n┃ • _rfkreact on_\n┃ • _rfkreact off_\n╰━━━━━━━━━━━━━━━━━━╯`,
    },
    { quoted: msg }
  );
});
