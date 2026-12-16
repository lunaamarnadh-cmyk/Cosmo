'use strict';

const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { Cosmo } = require('../lib');

const DATA_DIR = path.join(process.cwd(), 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'rfk_custom_songs.json');
const PING_AUDIO_FILE = path.join(DATA_DIR, 'rfk_ping_song.bin');
const MENU_AUDIO_FILE = path.join(DATA_DIR, 'rfk_menu_song.bin');

const DEFAULT_PING_URL = 'https://cosmo-uploader.onrender.com/dl/ZWRY-JPDb2KE';
const DEFAULT_MENU_URL = 'https://cosmo-uploader.onrender.com/dl/dSYlTVQzgxD-';

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadConfig() {
  ensureDir();
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    }
  } catch (_) {}
  return {
    pingUrl: DEFAULT_PING_URL,
    menuUrl: DEFAULT_MENU_URL,
    pingMime: 'audio/mp4',
    menuMime: 'audio/mp4',
  };
}

function saveConfig(cfg) {
  ensureDir();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2));
}

function extractAudioMessage(msg) {
  const m =
    msg.message?.ephemeralMessage?.message ||
    msg.message?.viewOnceMessage?.message ||
    msg.message;

  const quoted = m?.extendedTextMessage?.contextInfo?.quotedMessage;
  const target =
    quoted?.ephemeralMessage?.message ||
    quoted?.viewOnceMessage?.message ||
    quoted ||
    m;

  if (target?.audioMessage) {
    return {
      content: target.audioMessage,
      mimetype: target.audioMessage.mimetype || 'audio/mp4',
    };
  }
  return null;
}

async function downloadAudioBuf(audioContent) {
  const stream = await downloadContentFromMessage(audioContent, 'audio');
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Helper for ping_anim.js & menu_song.js
async function resolveSongPayload(type) {
  const cfg = loadConfig();
  const isPing = type === 'ping';
  const binPath = isPing ? PING_AUDIO_FILE : MENU_AUDIO_FILE;
  const fallbackUrl = isPing
    ? (process.env.PING_SONG || cfg.pingUrl || DEFAULT_PING_URL).trim()
    : (process.env.MENU_SONG || cfg.menuUrl || DEFAULT_MENU_URL).trim();
  const mime = isPing ? cfg.pingMime || 'audio/mp4' : cfg.menuMime || 'audio/mp4';

  if (fs.existsSync(binPath)) {
    try {
      const buf = fs.readFileSync(binPath);
      if (buf && buf.length > 0) {
        return { buffer: buf, mimetype: mime, url: fallbackUrl };
      }
    } catch (_) {}
  }

  if (fallbackUrl && /^https?:\/\//i.test(fallbackUrl)) {
    try {
      const res = await fetch(fallbackUrl, { redirect: 'follow' });
      if (res.ok) {
        const arr = await res.arrayBuffer();
        const buf = Buffer.from(arr);
        if (buf.length > 0) {
          return { buffer: buf, mimetype: mime, url: fallbackUrl };
        }
      }
    } catch (_) {}
  }

  return null;
}

async function handleSetSong(ctx, targetType) {
  const { sock, msg, jid } = ctx;
  const sendReply = async (text) =>
    await sock.sendMessage(jid, { text }, { quoted: msg });

  const rawArg = String(ctx.match || ctx.text || '').trim();
  const label = targetType === 'ping' ? 'PING AUDIO' : 'MENU AUDIO';
  const binPath = targetType === 'ping' ? PING_AUDIO_FILE : MENU_AUDIO_FILE;
  const cfg = loadConfig();

  // Case 1: Replied to an audio / voice note
  const audioInfo = extractAudioMessage(msg);
  if (audioInfo) {
    try {
      const buf = await downloadAudioBuf(audioInfo.content);
      if (!buf || buf.length === 0) {
        return await sendReply(
          `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ ഓഡിയോ ഫയൽ ഡൗൺലോഡ് ചെയ്യാനായില്ല!\n╰━━━━━━━━━━━━━━━━━━╯`
        );
      }
      ensureDir();
      fs.writeFileSync(binPath, buf);
      if (targetType === 'ping') {
        cfg.pingMime = audioInfo.mimetype;
        cfg.pingSource = 'whatsapp_audio';
      } else {
        cfg.menuMime = audioInfo.mimetype;
        cfg.menuSource = 'whatsapp_audio';
      }
      saveConfig(cfg);

      return await sendReply(
        `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n` +
          `┃ ✅ *${label} അപ്‌ഡേറ്റ് ചെയ്തു!*\n` +
          `┃ 📦 Size: ${(buf.length / 1024).toFixed(1)} KB\n` +
          `┃ 🎵 ഇനി *${targetType}* അടിക്കുമ്പോൾ ഈ ഓഡിയോ വരും!\n` +
          `╰━━━━━━━━━━━━━━━━━━╯`
      );
    } catch (err) {
      return await sendReply(
        `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ Error: ${err.message}\n╰━━━━━━━━━━━━━━━━━━╯`
      );
    }
  }

  // Case 2: Direct URL provided
  if (/^https?:\/\//i.test(rawArg)) {
    try {
      const res = await fetch(rawArg, { redirect: 'follow' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const arr = await res.arrayBuffer();
      const buf = Buffer.from(arr);
      if (!buf || buf.length === 0) throw new Error('Empty audio response');

      ensureDir();
      fs.writeFileSync(binPath, buf);
      if (targetType === 'ping') {
        cfg.pingUrl = rawArg;
        cfg.pingSource = rawArg;
      } else {
        cfg.menuUrl = rawArg;
        cfg.menuSource = rawArg;
      }
      saveConfig(cfg);

      return await sendReply(
        `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n` +
          `┃ ✅ *${label} ലിങ്ക് അപ്‌ഡേറ്റ് ചെയ്തു!*\n` +
          `┃ 🔗 ${rawArg}\n` +
          `╰━━━━━━━━━━━━━━━━━━╯`
      );
    } catch (err) {
      return await sendReply(
        `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ ലിങ്ക് സേവ് ചെയ്യാനായില്ല: ${err.message}\n╰━━━━━━━━━━━━━━━━━━╯`
      );
    }
  }

  return await sendReply(
    `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n` +
      `┃ 🎵 *${label} മാറ്റാൻ:*\n` +
      `┃ • ഏതെങ്കിലും ഓഡിയോയ്‌ക്കോ വോയിസ് നോട്ടിനോ\n` +
      `┃   Reply ആയി *${targetType === 'ping' ? '.setpingsong' : '.setmenusong'}* അയക്കുക\n` +
      `┃ • അല്ലെങ്കിൽ നേരിട്ട് ലിങ്ക് നൽകുക\n` +
      `╰━━━━━━━━━━━━━━━━━━╯`
  );
}

const cmds = [
  {
    pattern: 'setpingsong ?(.*)',
    alias: ['pingsong'],
    fromMe: true,
    desc: () => 'Set custom Ping audio from WhatsApp audio/voice note or URL',
    type: 'tools',
    async execute(ctx) {
      return await handleSetSong(ctx, 'ping');
    },
  },
  {
    pattern: 'setmenusong ?(.*)',
    alias: ['menusong'],
    fromMe: true,
    desc: () => 'Set custom Menu audio from WhatsApp audio/voice note or URL',
    type: 'tools',
    async execute(ctx) {
      return await handleSetSong(ctx, 'menu');
    },
  },
  {
    pattern: 'resetpingsong',
    fromMe: true,
    desc: () => 'Reset Ping audio to default',
    type: 'tools',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      if (fs.existsSync(PING_AUDIO_FILE)) fs.unlinkSync(PING_AUDIO_FILE);
      const cfg = loadConfig();
      cfg.pingUrl = DEFAULT_PING_URL;
      cfg.pingSource = 'default';
      saveConfig(cfg);
      await sock.sendMessage(
        jid,
        { text: '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ 🔄 *PING AUDIO ഡിഫോൾട്ടിലേക്ക് മാറ്റി!*\n╰━━━━━━━━━━━━━━━━━━╯' },
        { quoted: msg }
      );
    },
  },
  {
    pattern: 'resetmenusong',
    fromMe: true,
    desc: () => 'Reset Menu audio to default',
    type: 'tools',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      if (fs.existsSync(MENU_AUDIO_FILE)) fs.unlinkSync(MENU_AUDIO_FILE);
      const cfg = loadConfig();
      cfg.menuUrl = DEFAULT_MENU_URL;
      cfg.menuSource = 'default';
      saveConfig(cfg);
      await sock.sendMessage(
        jid,
        { text: '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ 🔄 *MENU AUDIO ഡിഫോൾട്ടിലേക്ക് മാറ്റി!*\n╰━━━━━━━━━━━━━━━━━━╯' },
        { quoted: msg }
      );
    },
  },
  {
    pattern: 'getsongs',
    fromMe: true,
    desc: () => 'Check active Ping and Menu audio sources',
    type: 'tools',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const cfg = loadConfig();
      const pingCustom = fs.existsSync(PING_AUDIO_FILE);
      const menuCustom = fs.existsSync(MENU_AUDIO_FILE);

      const info =
        `╭━━━〔 ☭ *RFK BOT • AUDIO STATUS* ☭ 〕━━━╮\n` +
        `┃ ⚡ *Ping Audio:* ${pingCustom ? 'Custom WhatsApp Audio ✅' : cfg.pingUrl}\n` +
        `┃ 📜 *Menu Audio:* ${menuCustom ? 'Custom WhatsApp Audio ✅' : cfg.menuUrl}\n` +
        `╰━━━━━━━━━━━━━━━━━━━━━━━━━╯`;

      await sock.sendMessage(jid, { text: info }, { quoted: msg });
    },
  },
];

for (const c of cmds) {
  Cosmo(
    {
      pattern: c.pattern,
      alias: c.alias,
      fromMe: c.fromMe,
      desc: c.desc,
      type: c.type,
    },
    c.execute
  );
}

module.exports = {
  commands: cmds,
  resolveSongPayload,
};
