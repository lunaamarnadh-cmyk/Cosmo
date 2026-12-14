'use strict';

const fs = require('fs');
const path = require('path');
const { Cosmo } = require('../lib');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STATE_FILE = path.join(DATA_DIR, 'autoreact.json');

const EMOJIS = ['❤️', '🔥', '✨', '⚡', '😍', '👍', '🎉', '💫', '💯', '😎'];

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
  pattern: 'autoreact ?(.*)',
  alias: ['areact', 'autoreaction'],
  fromMe: true,
  desc: () => 'Turn Auto Reaction ON or OFF',
  type: 'owner',
}, async (ctx) => {
  const { sock, msg, jid, match } = ctx;
  const arg = String(match || '').trim().toLowerCase();
  const state = loadState();

  if (arg === 'on' || arg === 'enable' || arg === 'true') {
    state.enabled = true;
    saveState(state);
    return await sock.sendMessage(
      jid,
      { text: '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ✅ *Auto Reaction:* _ON_\n╰━━━━━━━━━━━━━━━━━━╯' },
      { quoted: msg }
    );
  }

  if (arg === 'off' || arg === 'disable' || arg === 'false') {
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
      text: `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ⚡ *Auto Reaction Status:* _${statusText}_\n┃ 📌 *Usage:*\n┃ • _autoreact on_\n┃ • _autoreact off_\n╰━━━━━━━━━━━━━━━━━━╯`,
    },
    { quoted: msg }
  );
});

Cosmo({
  on: 'message',
  dontAddCommandList: true,
}, async (ctx) => {
  try {
    const state = loadState();
    if (!state.enabled) return;

    const { sock, msg, jid } = ctx;
    if (!sock || !msg || !msg.key || !jid) return;
    if (jid === 'status@broadcast' || msg.key.fromMe) return;

    const randomEmoji = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
    await sock.sendMessage(jid, {
      react: {
        text: randomEmoji,
        key: msg.key,
      },
    });
  } catch (_) {}
});
