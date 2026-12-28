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
const __rfkLib = (() => {
  for (const p of ["../lib", "../../lib", "../src/lib", "./lib"]) {
    try { return require(p); } catch (_) {}
  }
  throw new Error("RFK_LIB_NOT_FOUND");
})();

const DB_PATH = path.join(__dirname, "..", ".rfk_mention.json");
const PROTECTED_OWNERS = ["917907228818", "918086165391"];
const THUMB_URL = "https://files.catbox.moe/c6gg07.jpg";
const AUDIO_URLS = [
  "https://files.catbox.moe/27iybt.mpeg",
  "https://files.catbox.moe/cbgnyi.mpeg",
];

function cleanDigits(val) {
  return String(val || "").split(":")[0].split("@")[0].replace(/\D/g, "");
}

function isProtectedJid(jid) {
  const num = cleanDigits(jid);
  return PROTECTED_OWNERS.some((o) => num === o || num.endsWith(o) || o.endsWith(num));
}

function isAuthorized(message) {
  if (message?.isOwner || message?.isSudo || message?.fromMe || message?.key?.fromMe) {
    return true;
  }
  const sender = message?.sender || message?.participant || message?.key?.participant || "";
  return isProtectedJid(sender);
}

function loadMention() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const data = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
      return {
        status: data.status !== false,
        message: typeof data.message === "string" ? data.message : "",
      };
    }
  } catch (_) {}
  return { status: true, message: "" };
}

function saveMention(cfg) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(cfg, null, 2));
    return true;
  } catch (_) {
    return false;
  }
}

function getBodyText(message) {
  const m = message?.message || message?.msg?.message || {};
  return String(
    message?.body ||
      message?.text ||
      m.conversation ||
      m.extendedTextMessage?.text ||
      m.ephemeralMessage?.message?.extendedTextMessage?.text ||
      ""
  ).trim();
}

function extractMentions(message) {
  const m = message?.message || message?.msg?.message || {};
  const ctx =
    m.extendedTextMessage?.contextInfo ||
    m.imageMessage?.contextInfo ||
    m.videoMessage?.contextInfo ||
    m.ephemeralMessage?.message?.extendedTextMessage?.contextInfo ||
    {};
  return Array.isArray(ctx.mentionedJid) ? ctx.mentionedJid : [];
}

async function sendSafe(sock, jid, quoteMsg, payload) {
  if (typeof sock.sendMessage === "function") {
    return await sock.sendMessage(jid, payload, { quoted: quoteMsg });
  }
}

Cosmo(
  {
    on: "text",
    fromMe: false,
    dontAddCommandList: true,
  },
  async (message) => {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (!sock || !jid) return;

    const body = getBodyText(message);
    if (!body) return;

    // 1. .mention / mention കമാൻഡുകൾ
    const cmdMatch = body.match(/^[.!\/#]?mention(?:\s+([\s\S]*))?$/i);
    if (cmdMatch) {
      if (!isAuthorized(message)) {
        console.log("RFK_MENTION_AUTH_BLOCKED", message?.sender, message?.key?.fromMe);
        return;
      }

      const cfg = loadMention();
      const raw = String(cmdMatch[1] || "").trim();
      const lower = raw.toLowerCase();
      const q = message.msg || message;

      if (lower === "get") {
        return await sendSafe(sock, jid, q, {
          text: cfg.message || "_*Custom mention text not set yet (using default voice note)*_",
        });
      }
      if (lower === "reset") {
        cfg.message = "";
        saveMention(cfg);
        return await sendSafe(sock, jid, q, {
          text: "_*Mention text cleared! Reverted to voice note mode.*_",
        });
      }
      if (lower === "on") {
        cfg.status = true;
        saveMention(cfg);
        return await sendSafe(sock, jid, q, { text: "_Mention is now *ON* ✅_" });
      }
      if (lower === "off") {
        cfg.status = false;
        saveMention(cfg);
        return await sendSafe(sock, jid, q, { text: "_Mention is now *OFF* ❌_" });
      }
      if (raw) {
        cfg.message = raw;
        saveMention(cfg);
        return await sendSafe(sock, jid, q, { text: "_Mention message updated !_" });
      }

      const state = cfg.status ? "ON ✅" : "OFF ❌";
      return await sendSafe(sock, jid, q, {
        text:
          `_Mention is currently *${state}*_\n\n` +
          `_Use:_\n` +
          `_.mention on_\n` +
          `_.mention off_\n` +
          `_.mention get_\n` +
          `_.mention reset_\n` +
          `_.mention your text_`,
      });
    }

    // 2. ഓണർ മെൻഷൻ ഓട്ടോ-റിപ്ലൈ
    if (message.fromMe || message.key?.fromMe) return;
    const cfg = loadMention();
    if (!cfg.status) return;

    const mentions = extractMentions(message);
    if (!mentions.some((u) => isProtectedJid(u))) return;

    const ctxInfo = {
      externalAdReply: {
        title: "☭ RFK BOT • OWNER MENTION ☭",
        body: "അമർനാഥ് / RFK MODS",
        mediaType: 2,
        thumbnailUrl: THUMB_URL,
        sourceUrl: "https://youtube.com/@rfkmod4333",
      },
    };

    try {
      if (cfg.message) {
        await sendSafe(sock, jid, message.msg || message, {
          text: cfg.message,
          contextInfo: ctxInfo,
        });
      } else {
        const audioUrl = AUDIO_URLS[Math.floor(Math.random() * AUDIO_URLS.length)];
        await sendSafe(sock, jid, message.msg || message, {
          audio: { url: audioUrl },
          mimetype: "audio/mpeg",
          ptt: true,
          contextInfo: ctxInfo,
        });
      }
    } catch (_) {}
  }
);
