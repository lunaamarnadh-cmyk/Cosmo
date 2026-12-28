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

const DB_PATH = path.join(__dirname, "..", ".rfk_guard_settings.json");
const GLOBAL_SUDO = ["917907228818", "918086165391"];

function cleanDigits(val) {
  return String(val || "").split(":")[0].split("@")[0].replace(/\D/g, "");
}

function isGlobalOwner(message) {
  if (message?.isOwner || message?.isSudo || message?.fromMe || message?.key?.fromMe) {
    return true;
  }
  const num = cleanDigits(
    message?.sender ||
      message?.participant ||
      message?.key?.participant ||
      ""
  );
  return GLOBAL_SUDO.some((o) => num === o || num.endsWith(o) || o.endsWith(num));
}

function loadAllGuards() {
  try {
    if (fs.existsSync(DB_PATH)) {
      return JSON.parse(fs.readFileSync(DB_PATH, "utf8")) || {};
    }
  } catch (_) {}
  return {};
}

function saveAllGuards(data) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
  } catch (_) {}
}

function getGuard(jid) {
  const all = loadAllGuards();
  if (!all[jid]) {
    all[jid] = {
      antilink: false,
      antibot: false,
      antitag: false,
      antifake: false,
      allowedCodes: ["91"],
      tagLimit: 5,
    };
    saveAllGuards(all);
  }
  return all[jid];
}

function setGuard(jid, updated) {
  const all = loadAllGuards();
  all[jid] = updated;
  saveAllGuards(all);
}

Cosmo(
  {
    pattern: "guard ?(.*)",
    fromMe: false,
    desc: "Manage anti-link, anti-bot, anti-tag, anti-fake (admins & owners exempt)",
    type: "group",
  },
  async (message, match) => {
    const reply = async (txt) => {
      if (typeof message.reply === "function") return await message.reply(txt);
      const sock = message.sock || message.client;
      const jid = message.jid || message.chat || message.key?.remoteJid;
      if (sock && jid) {
        return await sock.sendMessage(jid, { text: txt }, { quoted: message.msg || message });
      }
    };

    const isGroup = Boolean(message.isGroup || (message.jid || "").endsWith("@g.us"));
    if (!isGroup) return await reply("_This command works only in groups._");

    const owner = isGlobalOwner(message);
    let admin = false;
    try {
      admin = typeof isAdmin === "function" ? await isAdmin(message) : false;
    } catch (_) {}

    if (!admin && !owner) {
      return await reply("_Only group admins or bot owners can change guard settings._");
    }

    const g = getGuard(message.jid);
    const rawArg = String(match || message.match || "").trim();
    const args = rawArg.split(/\s+/);
    const feature = (args[0] || "").toLowerCase();
    const state = (args[1] || "").toLowerCase();

    if (
      ["antilink", "antibot", "antitag", "antifake"].includes(feature) &&
      (state === "on" || state === "off")
    ) {
      g[feature] = state === "on";
      setGuard(message.jid, g);
      return await reply(
        `*RFK BOT Guard*\n• *${feature.toUpperCase()}*: *${state.toUpperCase()}*\n• *Admins & Owners*: Exempt`
      );
    }

    if (feature === "codes" && args[1]) {
      g.allowedCodes = args[1]
        .split(",")
        .map((c) => c.replace(/\D/g, ""))
        .filter(Boolean);
      setGuard(message.jid, g);
      return await reply(
        `*RFK BOT Anti-Fake*\nAllowed country codes: *${g.allowedCodes.join(", ")}*`
      );
    }

    return await reply(
      `*RFK BOT Group Guard (Admins & Owners Exempt)*\n\n` +
        `• *Antilink*: ${g.antilink ? "ON" : "OFF"}\n` +
        `• *Antibot*: ${g.antibot ? "ON" : "OFF"}\n` +
        `• *Antitag*: ${g.antitag ? "ON" : "OFF"}\n` +
        `• *Antifake*: ${g.antifake ? "ON" : "OFF"} (Codes: ${g.allowedCodes.join(", ")})\n\n` +
        `Usage:\n` +
        `• *.guard antilink on/off*\n` +
        `• *.guard antibot on/off*\n` +
        `• *.guard antitag on/off*\n` +
        `• *.guard antifake on/off*\n` +
        `• *.guard codes 91,971*`
    );
  }
);

Cosmo(
  {
    on: "text",
    fromMe: false,
    dontAddCommandList: true,
  },
  async (message) => {
    const isGroup = Boolean(message.isGroup || (message.jid || "").endsWith("@g.us"));
    if (!isGroup || message.fromMe || isGlobalOwner(message)) return;

    let senderIsAdmin = false;
    try {
      senderIsAdmin = typeof isAdmin === "function" ? await isAdmin(message) : false;
    } catch (_) {}
    if (senderIsAdmin) return;

    const g = getGuard(message.jid);
    if (!g.antilink && !g.antibot && !g.antitag && !g.antifake) return;

    let botAdmin = false;
    try {
      botAdmin = typeof isBotAdmin === "function" ? await isBotAdmin(message) : false;
    } catch (_) {}
    if (!botAdmin) return;

    const sock = message.sock || message.client;
    const body = message.body || message.text || "";
    const sender = message.sender || message.participant || message.key?.participant || "";
    const senderNum = cleanDigits(sender);

    const deleteMsg = async () => {
      try {
        if (typeof message.delete === "function") {
          await message.delete(message.key);
        } else if (sock && message.key) {
          await sock.sendMessage(message.jid, { delete: message.key });
        }
      } catch (_) {}
    };

    // 1. Anti-Bot
    if (g.antibot) {
      const msgId = message.key?.id || "";
      const isBotMsg =
        Boolean(message.key?.fromMe) ||
        msgId.startsWith("BAE5") ||
        msgId.startsWith("3EB0") ||
        msgId.length > 22;
      if (isBotMsg) {
        await deleteMsg();
        return;
      }
    }

    // 2. Anti-Fake (അനുവദനീയമല്ലാത്ത കൺട്രി കോഡ്)
    if (g.antifake && senderNum) {
      const allowed = g.allowedCodes.some((code) => senderNum.startsWith(code));
      if (!allowed) {
        await deleteMsg();
        try {
          if (sock) await sock.groupParticipantsUpdate(message.jid, [sender], "remove");
        } catch (_) {}
        return;
      }
    }

    // 3. Anti-Link
    if (g.antilink) {
      const hasLink = /(https?:\/\/|www\.|chat\.whatsapp\.com\/|t\.me\/|discord\.gg\/)/i.test(body);
      if (hasLink) {
        await deleteMsg();
        return;
      }
    }

    // 4. Anti-Tag (കൂട്ട ടാഗ് / മെൻഷൻ)
    if (g.antitag) {
      const mentions = message.mention || message.mentionedJid || [];
      if (Array.isArray(mentions) && mentions.length >= g.tagLimit) {
        await deleteMsg();
      }
    }
  }
);
