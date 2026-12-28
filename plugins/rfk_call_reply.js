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
const __rfkLib = (() => {
  for (const p of ["../lib", "../../lib", "../src/lib", "./lib"]) {
    try { return require(p); } catch (_) {}
  }
  throw new Error("RFK_LIB_NOT_FOUND");
})();

const GLOBAL_SUDO = ["917907228818", "918086165391"];
let callReplyEnabled = true;
let attached = false;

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

function attachCallListener(sock) {
  if (!sock?.ev || attached) return;
  attached = true;
  sock.ev.on("call", async (calls) => {
    if (!callReplyEnabled) return;
    for (const c of calls || []) {
      if (c.status !== "offer") continue;
      try {
        await sock.sendMessage(c.from, {
          text: "📵 *RFK BOT:* ഇപ്പോൾ കോൾ എടുക്കാൻ കഴിയില്ല. ദയവായി മെസ്സേജ് അയക്കുക.",
        });
      } catch (_) {}
    }
  });
}

Cosmo(
  {
    pattern: "rfkcall ?(.*)",
    fromMe: false,
    type: "tools",
    desc: "Toggle RFK incoming call auto-reply",
  },
  async (message, match) => {
    const sock = message.sock || message.client;
    attachCallListener(sock);
    if (!isAuthorized(message)) return;
    const arg = String(match || message.match || "").trim().toLowerCase();
    if (arg === "on") callReplyEnabled = true;
    else if (arg === "off") callReplyEnabled = false;
    else callReplyEnabled = !callReplyEnabled;
    return await message.reply(`📞 *RFK Call Auto-Reply:* *${callReplyEnabled ? "ON ✅" : "OFF ⭕"}*`);
  }
);

module.exports = { attachCallListener };
=======
const { Cosmo } = require("../lib");
const AUDIO_URL = "https://cosmo-uploader.onrender.com/dl/62le_6CBQZEp";
const COOLDOWN_MS = 60 * 1000;
const lastSent = new Map();
Cosmo({ on: "call" }, async (ctx) => {
  const sock = ctx?.sock || ctx?.conn;
  if (!sock) return;
  const rawCalls = Array.isArray(ctx?.calls) ? ctx.calls : (ctx?.call ? [ctx.call] : (Array.isArray(ctx) ? ctx : []));
  for (const c of rawCalls) {
    const from = c?.from || c?.chatId;
    const status = c?.status;
    if (!from || (status && status !== "offer")) continue;
    const now = Date.now();
    if (now - (lastSent.get(from) || 0) < COOLDOWN_MS) continue;
    lastSent.set(from, now);
    try {
      await sock.sendMessage(from, { audio: { url: AUDIO_URL }, mimetype: "audio/mpeg", ptt: false });
    } catch (e) { console.error("Call audio reply error:", e?.message || e); }
  }
});
>>>>>>> upstream/main
