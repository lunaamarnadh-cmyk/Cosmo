'use strict';

const fs = require('fs');
const path = require('path');
const { Cosmo } = require('../lib');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STATE_FILE = path.join(DATA_DIR, 'autoreact.json');

const EMOJIS = ['❤️', '🔥', '✨', '⚡', '😍', '👍', '🎉', '💫', '💯', '😎'];
const reactedIds = new Set();

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    }
  } catch (_) {}
  return { enabled: false };
}

function saveState(state) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (_) {}
}

Cosmo({
  pattern: 'rfkreact ?(.*)',
  alias: ['ar', 'reactall'],
  fromMe: true,
  desc: () => 'Turn RFK Auto Reaction ON or OFF (Text messages only)',
  type: 'owner',
}, async (ctx) => {
  const { sock, msg, jid } = ctx;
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
      { text: '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ✅ *Auto Reaction (Text Only):* _ON_\n╰━━━━━━━━━━━━━━━━━━╯' },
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
      text: `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ⚡ *Auto Reaction (Text Only):* _${statusText}_\n┃ 📌 *Usage:*\n┃ • _rfkreact on_\n┃ • _rfkreact off_\n╰━━━━━━━━━━━━━━━━━━╯`,
    },
    { quoted: msg }
  );
});

// React ONLY to text messages (both incoming and your own, ignoring audio/media/bot boxes)
Cosmo({
  on: 'text',
  dontAddCommandList: true,
}, async (ctx) => {
  try {
    const state = loadState();
    if (!state.enabled) return;

    const { sock, msg, jid } = ctx;
    if (!sock || !msg || !msg.key || !jid) return;
    if (jid === 'status@broadcast') return;

    const msgId = msg.key.id;
    if (!msgId || reactedIds.has(msgId)) return;

    const m = msg.message || {};
    const textBody = m.conversation || m.extendedTextMessage?.text || '';
    if (!textBody) return;

    // Ignore bot's own formatted replies so it doesn't react to itself
    if (textBody.includes('RFK BOT') || textBody.includes('COSMO IS STARTED')) return;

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
  } catch (_) {}
});
