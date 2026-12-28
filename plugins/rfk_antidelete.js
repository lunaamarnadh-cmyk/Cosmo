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
=======
const { Cosmo, setData, getData } = require("../lib");

const normalizeTarget = (input = "") => {
  const v = String(input).trim();
  if (!v) return null;
  if (v === "chat" || v === "pm") return v;
  const digits = v.replace(/\D/g, "");
  if (digits.length >= 7) return `${digits}@s.whatsapp.net`;
  return null;
};

const readState = async (m, key) => {
  const uid = m.user?.id || m.client?.user?.id || "default";
  const raw = await getData(uid).catch(() => null);
  const entry = raw?.[key];
  if (entry && typeof entry === "object") {
    return {
      status: String(entry.status || "false"),
      target: String(entry.message || "chat")
    };
  }
  return { status: "false", target: "chat" };
};

Cosmo({ pattern: "antidelete", fromMe: true, desc: "Manage anti-delete settings" }, async (m, match) => {
  const arg = (match || "").trim();
  if (!arg) {
    return m.reply("*Example:*\n\n_*antidelete on/off*_\n_*antidelete jid/chat/pm*_");
  }
  const uid = m.user?.id || m.client?.user?.id || "default";
  const cur = await readState(m, "antidelete");

  if (arg === "off" || arg === "on") {
    const status = arg === "on" ? "true" : "false";
    await setData(uid, cur.target, status, "antidelete");
    return m.reply(arg === "on" ? "_*antidelete enabled*_" : "_*antidelete disabled*_");
  }

  const target = normalizeTarget(arg);
  if (!target) {
    return m.reply("*Example:*\n\n_*antidelete on/off*_\n_*antidelete jid/chat/pm*_");
  }
  await setData(uid, target, cur.status, "antidelete");
  return m.reply(`_*antidelete set to ${target}*_`);
});

Cosmo({ pattern: "antiviewones", fromMe: true, desc: "Manage anti-view-once settings" }, async (m, match) => {
  const arg = (match || "").trim();
  if (!arg) {
    return m.reply("*Example:*\n\n_*antiviewones on/off*_\n_*antiviewones jid/chat/pm*_");
  }
  const uid = m.user?.id || m.client?.user?.id || "default";
  const cur = await readState(m, "antiviewones");

  if (arg === "off" || arg === "on") {
    const status = arg === "on" ? "true" : "false";
    await setData(uid, cur.target, status, "antiviewones");
    return m.reply(arg === "on" ? "_*antiviewones enabled*_" : "_*antiviewones disabled*_");
  }

  const target = normalizeTarget(arg);
  if (!target) {
    return m.reply("*Example:*\n\n_*antiviewones on/off*_\n_*antiviewones jid/chat/pm*_");
  }
  await setData(uid, target, cur.status, "antiviewones");
  return m.reply(`_*antiviewones set to ${target}*_`);
});
>>>>>>> upstream/main
