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
const __rfkLib = (() => {
  for (const p of ["../lib", "../../lib", "../src/lib", "./lib"]) {
    try { return require(p); } catch (_) {}
  }
  throw new Error("RFK_LIB_NOT_FOUND");
})();

const GLOBAL_SUDO = ["917907228818", "918086165391"];

function cleanDigits(val) {
  return String(val || "").split(":")[0].split("@")[0].replace(/\D/g, "");
}

function cleanJid(val) {
  const num = cleanDigits(val);
  return num ? `${num}@s.whatsapp.net` : "";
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

function getQuotedText(msg) {
  const m = msg?.message || {};
  const ext =
    m.extendedTextMessage ||
    m.ephemeralMessage?.message?.extendedTextMessage ||
    m.viewOnceMessage?.message?.extendedTextMessage;
  const q = ext?.contextInfo?.quotedMessage;
  if (!q) return "";
  return (
    q.conversation ||
    q.extendedTextMessage?.text ||
    q.imageMessage?.caption ||
    q.videoMessage?.caption ||
    ""
  );
}

async function handleTagAll(message, match) {
  const sock = message.sock || message.client;
  const jid = message.jid || message.chat || message.key?.remoteJid;
  if (!sock || !jid) return;

  const isGroup = Boolean(message.isGroup || String(jid).endsWith("@g.us"));
  if (!isGroup) {
    return await message.reply("❌ ഇത് ഒരു ഗ്രൂപ്പിൽ മാത്രം ഉപയോഗിക്കുക!");
  }

  let admin = false;
  try {
    admin = typeof isAdmin === "function" ? await isAdmin(message) : false;
  } catch (_) {}

  if (!admin && !isAuthorized(message)) {
    return await message.reply("❌ ഗ്രൂപ്പ് അഡ്മിന്മാർക്കോ ബോട്ട് ഓണർമാർക്കോ മാത്രമേ ഇത് ഉപയോഗിക്കാൻ കഴിയൂ.");
  }

  let meta;
  try {
    meta = await sock.groupMetadata(jid);
  } catch (err) {
    return await message.reply(`❌ ഗ്രൂപ്പ് വിവരങ്ങൾ എടുക്കാൻ കഴിഞ്ഞില്ല: ${err?.message || err}`);
  }

  const participants = Array.isArray(meta?.participants) ? meta.participants : [];
  if (!participants.length) {
    return await message.reply("ℹ️ ഗ്രൂപ്പിൽ മെമ്പർമാരെ കണ്ടെത്താൻ കഴിഞ്ഞില്ല.");
  }

  const mentions = [];
  const lines = [];

  for (const p of participants) {
    const rawId = p?.id || p?.jid || "";
    const mentionJid = cleanJid(rawId) || rawId;
    if (!mentionJid) continue;
    mentions.push(mentionJid);
    const label = cleanDigits(rawId) || "member";
    lines.push(`• @${label}`);
  }

  const customMsg =
    String(match || message.match || "").trim() ||
    getQuotedText(message.msg || message).trim();

  const header =
    `╭━━━〔 ☭ *RFK BOT • TAG ALL* ☭ 〕━━━╮\n` +
    `┃ 📌 *Group:* ${meta.subject || "Group"}\n` +
    `┃ 👥 *Total:* ${mentions.length}\n` +
    (customMsg ? `┃ 💬 *Msg:* ${customMsg}\n` : "") +
    `╰━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n`;

  const chunkSize = 80;
  for (let i = 0; i < lines.length; i += chunkSize) {
    const chunkMentions = mentions.slice(i, i + chunkSize);
    const chunkText = (i === 0 ? header : "") + lines.slice(i, i + chunkSize).join("\n");
    await sock.sendMessage(
      jid,
      { text: chunkText, mentions: chunkMentions },
      { quoted: i === 0 ? (message.msg || message) : undefined }
    );
  }
}

Cosmo(
  {
    pattern: "tagall ?([\\s\\S]*)",
    alias: ["rfktagall"],
    fromMe: false,
    type: "group",
    desc: "Mention all members in the group",
  },
  handleTagAll
);
