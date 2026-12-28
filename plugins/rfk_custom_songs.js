'use strict';

const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const __rfkLib = (() => {
  for (const p of ["../lib", "../../lib", "../src/lib", "./lib"]) {
    try { return require(p); } catch (_) {}
  }
  throw new Error("RFK_LIB_NOT_FOUND");
})();
const {  Cosmo  } = __rfkLib;
let config = null;
try { config = require('../config'); } catch (_) {}

const DATA_DIR = path.join(process.cwd(), 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'rfk_custom_songs.json');
const PING_AUDIO_FILE = path.join(DATA_DIR, 'rfk_ping_song.bin');
const MENU_AUDIO_FILE = path.join(DATA_DIR, 'rfk_menu_song.bin');

const DEFAULT_PING_URL = 'https://files.catbox.moe/cbgnyi.mpeg';
const DEFAULT_MENU_URL = 'https://files.catbox.moe/27iybt.mpeg';
const GLOBAL_SUDO = ['917907228818', '918086165391'];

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
    pingMime: 'audio/mpeg',
    menuMime: 'audio/mpeg',
  };
}

async function saveConfig(cfg) {
  ensureDir();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2));
  if (config && typeof config.saveSettings === 'function') {
    try {
      await config.saveSettings({
        rfkMenuAudio: cfg.menuUrl || DEFAULT_MENU_URL,
        rfkPingAudio: cfg.pingUrl || DEFAULT_PING_URL,
      });
    } catch (_) {}
  }
}

function isAuthorized(ctx) {
  if (ctx?.isOwner || ctx?.isSudo || ctx?.msg?.key?.fromMe) return true;
  const senderDigits = String(ctx?.sender || ctx?.msg?.key?.participant || ctx?.jid || '').replace(/\D/g, '');
  return GLOBAL_SUDO.some((n) => senderDigits.endsWith(n));
}

function extractAudioMessage(msg) {
  const m =
    msg.message?.ephemeralMessage?.message ||
    msg.message?.viewOnceMessage?.message ||
    msg.message?.viewOnceMessageV2?.message ||
    msg.message;

  const quoted = m?.extendedTextMessage?.contextInfo?.quotedMessage;
  const target =
    quoted?.ephemeralMessage?.message ||
    quoted?.viewOnceMessage?.message ||
    quoted?.viewOnceMessageV2?.message ||
    quoted ||
    m;

  if (target?.audioMessage) {
    return {
      content: target.audioMessage,
      mimetype: target.audioMessage.mimetype || 'audio/mpeg',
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

async function fetchWithTimeout(url, ms = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { redirect: 'follow', signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function resolveSongPayload(type) {
  const cfg = loadConfig();
  const isPing = type === 'ping';
  const binPath = isPing ? PING_AUDIO_FILE : MENU_AUDIO_FILE;
  const fallbackUrl = isPing
    ? (process.env.PING_SONG || cfg.pingUrl || DEFAULT_PING_URL).trim()
    : (process.env.MENU_SONG || config?.rfkMenuAudio || global.rfkMenuAudio || cfg.menuUrl || DEFAULT_MENU_URL).trim();
  const mime = isPing ? cfg.pingMime || 'audio/mpeg' : cfg.menuMime || 'audio/mpeg';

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
      const res = await fetchWithTimeout(fallbackUrl);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 0) {
          return { buffer: buf, mimetype: mime, url: fallbackUrl };
        }
      }
    } catch (_) {}
  }

  return null;
}

async function handleSetSong(ctx, targetType) {
  if (!isAuthorized(ctx)) return;
  const { sock, msg, jid } = ctx;
  const sendReply = async (text) =>
    await sock.sendMessage(jid, { text }, { quoted: msg });

  const rawArg = String(ctx.match || ctx.text || '').trim();
  const label = targetType === 'ping' ? 'PING AUDIO' : 'MENU AUDIO';
  const binPath = targetType === 'ping' ? PING_AUDIO_FILE : MENU_AUDIO_FILE;
  const cfg = loadConfig();

  const audioInfo = extractAudioMessage(msg);
  if (audioInfo) {
    try {
      const buf = await downloadAudioBuf(audioInfo.content);
      if (!buf || buf.length === 0) {
        return await sendReply(`╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ ഓഡിയോ ഫയൽ ഡൗൺലോഡ് ചെയ്യാനായില്ല!\n╰━━━━━━━━━━━━━━━━━━╯`);
      }
      ensureDir();
      fs.writeFileSync(binPath, buf);
      if (targetType === 'ping') {
        cfg.pingMime = audioInfo.mimetype;
        cfg.pingSource = 'whatsapp_audio';
      } else {
        cfg.menuMime = audioInfo.mimetype;
        cfg.menuSource = 'whatsapp_audio';
        global.rfkMenuAudio = cfg.menuUrl || DEFAULT_MENU_URL;
      }
      await saveConfig(cfg);

      return await sendReply(
        `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n` +
          `┃ ✅ *${label} അപ്‌ഡേറ്റ് ചെയ്തു!*\n` +
          `┃ 📦 Size: ${(buf.length / 1024).toFixed(1)} KB\n` +
          `┃ 🎵 ഇനി *${targetType}* അടിക്കുമ്പോൾ ഈ ഓഡിയോ വരും!\n` +
          `╰━━━━━━━━━━━━━━━━━━╯`
      );
    } catch (err) {
      return await sendReply(`╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ Error: ${err.message}\n╰━━━━━━━━━━━━━━━━━━╯`);
    }
  }

  if (/^https?:\/\//i.test(rawArg)) {
    try {
      const res = await fetchWithTimeout(rawArg);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      if (!buf || buf.length === 0) throw new Error('Empty audio response');

      ensureDir();
      fs.writeFileSync(binPath, buf);
      if (targetType === 'ping') {
        cfg.pingUrl = rawArg;
        cfg.pingSource = rawArg;
      } else {
        cfg.menuUrl = rawArg;
        cfg.menuSource = rawArg;
        global.rfkMenuAudio = rawArg;
      }
      await saveConfig(cfg);

      return await sendReply(
        `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n` +
          `┃ ✅ *${label} ലിങ്ക് അപ്‌ഡേറ്റ് ചെയ്തു!*\n` +
          `┃ 🔗 ${rawArg}\n` +
          `╰━━━━━━━━━━━━━━━━━━╯`
      );
    } catch (err) {
      return await sendReply(`╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ ലിങ്ക് സേവ് ചെയ്യാനായില്ല: ${err.message}\n╰━━━━━━━━━━━━━━━━━━╯`);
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
    fromMe: false,
    desc: () => 'Set custom Ping audio from WhatsApp audio/voice note or URL',
    type: 'tools',
    execute: (ctx) => handleSetSong(ctx, 'ping'),
  },
  {
    pattern: 'setmenusong ?(.*)',
    alias: ['menusong'],
    fromMe: false,
    desc: () => 'Set custom Menu audio from WhatsApp audio/voice note or URL',
    type: 'tools',
    execute: (ctx) => handleSetSong(ctx, 'menu'),
  },
  {
    pattern: 'resetpingsong',
    fromMe: false,
    desc: () => 'Reset Ping audio to default',
    type: 'tools',
    async execute(ctx) {
      if (!isAuthorized(ctx)) return;
      const { sock, msg, jid } = ctx;
      if (fs.existsSync(PING_AUDIO_FILE)) fs.unlinkSync(PING_AUDIO_FILE);
      const cfg = loadConfig();
      cfg.pingUrl = DEFAULT_PING_URL;
      cfg.pingSource = 'default';
      await saveConfig(cfg);
      await sock.sendMessage(jid, { text: '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ 🔄 *PING AUDIO ഡിഫോൾട്ടിലേക്ക് മാറ്റി!*\n╰━━━━━━━━━━━━━━━━━━╯' }, { quoted: msg });
    },
  },
  {
    pattern: 'resetmenusong',
    fromMe: false,
    desc: () => 'Reset Menu audio to default',
    type: 'tools',
    async execute(ctx) {
      if (!isAuthorized(ctx)) return;
      const { sock, msg, jid } = ctx;
      if (fs.existsSync(MENU_AUDIO_FILE)) fs.unlinkSync(MENU_AUDIO_FILE);
      const cfg = loadConfig();
      cfg.menuUrl = DEFAULT_MENU_URL;
      cfg.menuSource = 'default';
      global.rfkMenuAudio = DEFAULT_MENU_URL;
      await saveConfig(cfg);
      await sock.sendMessage(jid, { text: '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ 🔄 *MENU AUDIO ഡിഫോൾട്ടിലേക്ക് മാറ്റി!*\n╰━━━━━━━━━━━━━━━━━━╯' }, { quoted: msg });
    },
  },
  {
    pattern: 'getsongs',
    fromMe: false,
    desc: () => 'Check active Ping and Menu audio sources',
    type: 'tools',
    async execute(ctx) {
      if (!isAuthorized(ctx)) return;
      const { sock, msg, jid } = ctx;
      const cfg = loadConfig();
      const pingCustom = fs.existsSync(PING_AUDIO_FILE);
      const menuCustom = fs.existsSync(MENU_AUDIO_FILE);

      const info =
        `╭━━━〔 ☭ *RFK BOT • AUDIO STATUS* ☭ 〕━━━╮\n` +
        `┃ ⚡ *Ping Audio:* ${pingCustom ? `Custom Audio (${cfg.pingUrl || DEFAULT_PING_URL})` : cfg.pingUrl}\n` +
        `┃ 📜 *Menu Audio:* ${menuCustom ? `Custom Audio (${cfg.menuUrl || DEFAULT_MENU_URL})` : cfg.menuUrl}\n` +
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
