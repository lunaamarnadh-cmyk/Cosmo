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
const store = new Map();
let enabled = true;

function cleanDigits(val) {
  return String(val || "").split(":")[0].split("@")[0].replace(/\D/g, "");
}

function isAuthorized(message) {
  if (message?.isOwner || message?.isSudo || message?.fromMe || message?.key?.fromMe) {
    return true;
  }
  const num = cleanDigits(message?.sender || message?.participant || message?.key?.participant || "");
  return GLOBAL_SUDO.some((o) => num === o || num.endsWith(o));
}

Cosmo(
  {
    pattern: "rfkantidelete ?(.*)",
    fromMe: false,
    type: "tools",
    desc: "Toggle RFK Anti-Delete recovery",
  },
  async (message, match) => {
    if (!isAuthorized(message)) return;
    const arg = String(match || message.match || "").trim().toLowerCase();
    if (arg === "on") enabled = true;
    else if (arg === "off") enabled = false;
    else enabled = !enabled;
    return await message.reply(`🗑️ *RFK Anti-Delete:* *${enabled ? "ON ✅" : "OFF ⭕"}*`);
  }
);

Cosmo(
  {
    on: "text",
    fromMe: false,
    dontAddCommandList: true,
  },
  async (message) => {
    if (!enabled || !message?.key?.id) return;
    const chatJid = message.jid || message.chat || message.key.remoteJid;
    const text = message.body || message.text || message.message?.conversation || message.message?.extendedTextMessage?.text || "";
    if (!text) return;
    store.set(`${chatJid}:${message.key.id}`, {
      text,
      sender: message.sender || message.key.participant || chatJid,
      time: Date.now(),
    });
    if (store.size > 2000) {
      const oldest = store.keys().next().value;
      store.delete(oldest);
    }
  }
);

module.exports = { store };
