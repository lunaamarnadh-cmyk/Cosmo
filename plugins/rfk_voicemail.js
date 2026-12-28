<<<<<<< HEAD
"use strict";


const __rfkMod = (() => {
  const rels = ["../lib/nora", "../lib", "../handlers", "../../lib/nora", "../../lib"];
  for (const r of rels) {
    try {
      const m = require(r);
      if (m && (m.Cosmo || m.System || typeof m === "function")) return m;
    } catch (_) {}
  }
  if (global && global.Cosmo) return { Cosmo: global.Cosmo };
  return { Cosmo: (cfg, cb) => { global.__rfkPending = global.__rfkPending || []; global.__rfkPending.push({ cfg, cb }); } };
})();
const Cosmo = __rfkMod.Cosmo || __rfkMod.System || __rfkMod;
const fs = require("fs");
const path = require("path");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
const __rfkLib = (() => {
  for (const p of ["../lib", "../../lib", "../src/lib", "./lib"]) {
    try { return require(p); } catch (_) {}
  }
  throw new Error("RFK_LIB_NOT_FOUND");
})();

const DB_PATH = path.join(__dirname, "..", ".rfk_voicemail.json");
const GLOBAL_SUDO = ["917907228818", "918086165391"];
let attached = false;

function cleanDigits(val) {
  return String(val || "").split(":")[0].split("@")[0].replace(/\D/g, "");
}

function isAuthorized(message) {
  if (message?.isOwner || message?.isSudo || message?.fromMe || message?.key?.fromMe) {
    return true;
  }
  const num = cleanDigits(
    message?.sender || message?.participant || message?.key?.participant || ""
  );
  return GLOBAL_SUDO.some((o) => num === o || num.endsWith(o) || o.endsWith(num));
}

function loadVM() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const data = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
      return {
        enabled: Boolean(data.enabled),
        mimetype: data.mimetype || "audio/mpeg",
        base64: data.base64 || "",
      };
    }
  } catch (_) {}
  return { enabled: false, mimetype: "audio/mpeg", base64: "" };
}

function saveVM(vm) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(vm, null, 2));
  } catch (_) {}
}

function getQuotedAudio(msg) {
  const m = msg?.message || {};
  const ctx =
    m.extendedTextMessage?.contextInfo ||
    m.ephemeralMessage?.message?.extendedTextMessage?.contextInfo ||
    {};
  const q = ctx.quotedMessage || {};
  return q.audioMessage || null;
}

async function downloadAudioBuffer(audioMsg) {
  const stream = await downloadContentFromMessage(audioMsg, "audio");
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

function attachVoicemailListener(sock) {
  if (!sock?.ev || attached) return;
  attached = true;

  sock.ev.on("call", async (calls) => {
    const vm = loadVM();
    if (!vm.enabled || !vm.base64) return;

    for (const c of calls || []) {
      if (c.status !== "offer") continue;
      try {
        await sock.sendMessage(c.from, {
          audio: Buffer.from(vm.base64, "base64"),
          mimetype: vm.mimetype || "audio/mpeg",
          ptt: true,
        });
      } catch (_) {}
    }
  });
=======
'use strict';

const fs = require('fs');
const path = require('path');
const { Cosmo } = require('../lib');

let downloadContentFromMessage = null;
try {
  ({ downloadContentFromMessage } = require('@whiskeysockets/baileys'));
} catch (_) {}

const STATE_FILE = path.join(__dirname, '..', 'lib', 'rfk_voicemail_state.json');
const CUSTOM_AUDIO = path.join(__dirname, '..', 'lib', 'rfk_voicemail_custom.mp3');
const DEFAULT_AUDIO = path.join(__dirname, '..', 'plugins', 'assets', 'voicemail.mp3');
const DEFAULT_URL = 'https://cosmo-uploader.onrender.com/dl/VkzAdSGkB17d';

function readState() {
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    return {
      active: Boolean(raw?.active),
      mimetype: raw?.mimetype || 'audio/mpeg',
      ptt: Boolean(raw?.ptt),
      customPath: raw?.customPath || null,
      audioUrl: raw?.audioUrl || DEFAULT_URL,
    };
  } catch {
    return {
      active: true,
      mimetype: 'audio/mpeg',
      ptt: true,
      customPath: null,
      audioUrl: DEFAULT_URL,
    };
  }
}

function writeState(state) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n', 'utf8');
}

async function fetchAudioBuffer(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const contentType = res.headers.get('content-type') || '';
  const arrBuf = await res.arrayBuffer();
  const buf = Buffer.from(arrBuf);
  if (!buf.length) throw new Error('Empty audio buffer');
  return { buf, contentType };
}

async function sendVoiceMailAudio(sock, jid, quotedMsg = null) {
  const state = readState();
  const opts = quotedMsg ? { quoted: quotedMsg } : undefined;

  if (state.customPath && fs.existsSync(state.customPath)) {
    const isOgg = String(state.mimetype).includes('ogg') || state.customPath.endsWith('.ogg');
    await sock.sendMessage(
      jid,
      {
        audio: fs.readFileSync(state.customPath),
        mimetype: isOgg ? 'audio/ogg; codecs=opus' : state.mimetype || 'audio/mpeg',
        ptt: Boolean(state.ptt),
      },
      opts
    );
    return 'custom';
  }

  const url = state.audioUrl || process.env.RFK_VOICEMAIL_AUDIO_URL || DEFAULT_URL;
  if (url) {
    try {
      const { buf, contentType } = await fetchAudioBuffer(url);
      const isOgg = contentType.includes('ogg') || /\.ogg(\?|$)/i.test(url);
      await sock.sendMessage(
        jid,
        {
          audio: buf,
          mimetype: isOgg ? 'audio/ogg; codecs=opus' : 'audio/mpeg',
          ptt: Boolean(state.ptt),
        },
        opts
      );
      return 'url-buffer';
    } catch (_) {
      const isOgg = /\.ogg(\?|$)/i.test(url);
      await sock.sendMessage(
        jid,
        {
          audio: { url },
          mimetype: isOgg ? 'audio/ogg; codecs=opus' : 'audio/mpeg',
          ptt: Boolean(state.ptt),
        },
        opts
      );
      return 'url-stream';
    }
  }

  if (fs.existsSync(DEFAULT_AUDIO)) {
    await sock.sendMessage(
      jid,
      {
        audio: fs.readFileSync(DEFAULT_AUDIO),
        mimetype: 'audio/mpeg',
        ptt: Boolean(state.ptt),
      },
      opts
    );
    return 'default';
  }

  return null;
>>>>>>> upstream/main
}

Cosmo(
  {
<<<<<<< HEAD
    pattern: "voicemail ?([\\s\\S]*)",
    alias: ["rfkvoicemail", "vm"],
    fromMe: false,
    type: "manage",
    desc: "Set a voice mail audio sent when someone calls you",
  },
  async (message, match) => {
    const sock = message.sock || message.client;
    attachVoicemailListener(sock);

    if (!isAuthorized(message)) return;

    const vm = loadVM();
    const arg = String(match || message.match || "").trim().toLowerCase();

    if (arg === "on" || arg === "active") {
      if (!vm.base64) {
        return await message.reply(
          "⚠️ ആദ്യം ഒരു ഓഡിയോയ്ക്ക് Reply ആയി `.voicemail` അയച്ച് സേവ് ചെയ്യുക."
        );
      }
      vm.enabled = true;
      saveVM(vm);
      return await message.reply("✅ *RFK Voice Mail ENABLED!*");
    }

    if (arg === "off" || arg === "disable") {
      vm.enabled = false;
      saveVM(vm);
      return await message.reply("⭕ *RFK Voice Mail DISABLED!*");
    }

    if (arg === "reset") {
      vm.enabled = false;
      vm.base64 = "";
      saveVM(vm);
      return await message.reply("🔄 *RFK Voice Mail reset done!*");
    }

    const quotedAudio = getQuotedAudio(message.msg || message);
    if (quotedAudio) {
      try {
        const buffer = await downloadAudioBuffer(quotedAudio);
        vm.mimetype = quotedAudio.mimetype || "audio/mpeg";
        vm.base64 = buffer.toString("base64");
        saveVM(vm);
        return await message.reply(
          `🎙️ *RFK Voice Mail Audio Updated!*\nStatus: *${vm.enabled ? "ON ✅" : "OFF ⭕"}*\nഓൺ ചെയ്യാൻ: *.voicemail on*`
        );
      } catch (err) {
        return await message.reply(`❌ ഓഡിയോ ഡൗൺലോഡ് ചെയ്യാൻ കഴിഞ്ഞില്ല: ${err?.message || err}`);
      }
    }

    return await message.reply(
      `📞 *RFK Voice Mail Status:* *${vm.enabled ? "ACTIVE ✅" : "NOT ACTIVE ⭕"}*\n` +
        `🎵 *Audio Saved:* *${vm.base64 ? "YES" : "NO"}*\n\n` +
        `*Usage:*\n` +
        `• ഓഡിയോയ്ക്ക് Reply ആയി *.voicemail* (സേവ് ചെയ്യാൻ)\n` +
        `• *.voicemail on* / *.voicemail off*\n` +
        `• *.voicemail reset*`
=======
    pattern: 'voicemail ?(.*)',
    alias: ['വോയിസ്മെയിൽ'],
    fromMe: true,
    desc: '☭ RFK BOT ☭ voicemail toggle, audio URL/reply setter & test',
    type: 'manage',
  },
  async (ctx) => {
    const { sock, msg, jid, match } = ctx;
    const rawArg = String(match?.[1] || '').trim();
    const lower = rawArg.toLowerCase();
    const state = readState();

    if (lower === 'on' || lower === 'active') {
      writeState({ ...state, active: true });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Enabled* (RFK BOT)' }, { quoted: msg });
      return;
    }

    if (lower === 'off' || lower === 'disable') {
      writeState({ ...state, active: false });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Disabled* (RFK BOT)' }, { quoted: msg });
      return;
    }

    if (lower === 'ptt on' || lower === 'ptt off') {
      const ptt = lower === 'ptt on';
      writeState({ ...state, ptt });
      await sock.sendMessage(jid, { text: `☭ *Voice Mail PTT:* ${ptt ? 'ON' : 'OFF'}` }, { quoted: msg });
      return;
    }

    if (lower.startsWith('audio ') || lower.startsWith('url ')) {
      const url = rawArg.replace(/^(audio|url)\s+/i, '').trim();
      if (!/^https?:\/\//i.test(url)) {
        await sock.sendMessage(jid, { text: '⚠️ ശരിയായ `https://` ഓഡിയോ ലിങ്ക് നൽകുക.' }, { quoted: msg });
        return;
      }
      try {
        const { buf, contentType } = await fetchAudioBuffer(url);
        const isOgg = contentType.includes('ogg') || /\.ogg(\?|$)/i.test(url);
        const ext = isOgg ? '.ogg' : '.mp3';
        const outPath = path.join(__dirname, '..', 'lib', `rfk_voicemail_custom${ext}`);
        fs.writeFileSync(outPath, buf);
        writeState({
          ...state,
          audioUrl: url,
          customPath: outPath,
          mimetype: isOgg ? 'audio/ogg; codecs=opus' : 'audio/mpeg',
        });
        await sock.sendMessage(jid, { text: '☭ *Voice Mail Audio Downloaded & Saved*' }, { quoted: msg });
      } catch (err) {
        writeState({ ...state, audioUrl: url, customPath: null });
        await sock.sendMessage(
          jid,
          { text: `⚠️ URL ഡൗൺലോഡ് പരാജയപ്പെട്ടു (${err.message}). ലിങ്ക് സേവ് ചെയ്തിട്ടുണ്ട്.` },
          { quoted: msg }
        );
      }
      return;
    }

    if (lower === 'reset') {
      writeState({
        active: state.active,
        mimetype: 'audio/mpeg',
        ptt: false,
        customPath: null,
        audioUrl: DEFAULT_URL,
      });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Reset to Default*' }, { quoted: msg });
      return;
    }

    if (lower === 'test') {
      const source = await sendVoiceMailAudio(sock, jid, msg);
      if (!source) {
        await sock.sendMessage(jid, { text: '⚠️ ഓഡിയോ ഫയലോ URL-ഓ കണ്ടെത്താനായില്ല.' }, { quoted: msg });
      }
      return;
    }

    const quoted = msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const audioMsg = quoted?.audioMessage || msg?.message?.audioMessage;
    if (audioMsg) {
      const target = quoted?.audioMessage
        ? {
            key: {
              remoteJid: jid,
              id: msg.message.extendedTextMessage.contextInfo.stanzaId,
              participant: msg.message.extendedTextMessage.contextInfo.participant,
            },
            message: quoted,
          }
        : msg;

      let media;
      if (typeof sock.downloadMediaMessage === 'function') {
        media = await sock.downloadMediaMessage(target, 'buffer');
      } else if (downloadContentFromMessage) {
        const stream = await downloadContentFromMessage(audioMsg, 'audio');
        const chunks = [];
        for await (const chunk of stream) chunks.push(Buffer.from(chunk));
        media = Buffer.concat(chunks);
      } else {
        await sock.sendMessage(
          jid,
          { text: '⚠️ Media downloader ലഭ്യമല്ല. `voicemail audio <URL>` ഉപയോഗിക്കുക.' },
          { quoted: msg }
        );
        return;
      }

      const buf = Buffer.isBuffer(media) ? media : Buffer.from(media);
      const mime = audioMsg.mimetype || 'audio/mpeg';
      const ext = mime.includes('ogg') ? '.ogg' : '.mp3';
      const outPath = path.join(__dirname, '..', 'lib', `rfk_voicemail_custom${ext}`);
      fs.writeFileSync(outPath, buf);
      writeState({
        active: state.active,
        mimetype: mime,
        ptt: Boolean(audioMsg.ptt),
        customPath: outPath,
        audioUrl: null,
      });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Audio Updated (From Reply)*' }, { quoted: msg });
      return;
    }

    const hasCustom = state.customPath && fs.existsSync(state.customPath);
    const hasUrl = Boolean(state.audioUrl || process.env.RFK_VOICEMAIL_AUDIO_URL || DEFAULT_URL);
    const hasDefault = fs.existsSync(DEFAULT_AUDIO);

    await sock.sendMessage(
      jid,
      {
        text:
          `╭━━━〔 ☭ 𝐑𝐅𝐊 𝐁𝐎𝐓 ☭ 〕━━━┈⊷\n` +
          `┃ *Status* : ${state.active ? 'ACTIVE' : 'OFF'}\n` +
          `┃ *PTT*    : ${state.ptt ? 'ON (Voice Note)' : 'OFF (Audio)'}\n` +
          `┃ *Audio*  : ${hasCustom ? 'Custom File' : hasUrl ? 'URL' : hasDefault ? 'Default mp3' : 'Not found'}\n` +
          `╰━━━━━━━━━━━━━━━┈⊷\n` +
          `• \`voicemail on\` / \`off\`\n` +
          `• \`voicemail audio <URL>\`\n` +
          `• \`voicemail ptt on\` / \`ptt off\`\n` +
          `• \`voicemail test\`\n` +
          `• ഓഡിയോയ്ക്ക് റിപ്ലൈ ചെയ്ത് \`voicemail\``,
      },
      { quoted: msg }
>>>>>>> upstream/main
    );
  }
);

<<<<<<< HEAD
module.exports = { attachVoicemailListener };
=======
module.exports = { readState, sendVoiceMailAudio, CUSTOM_AUDIO };
>>>>>>> upstream/main
