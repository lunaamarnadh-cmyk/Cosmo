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

const DB_PATH = path.join(__dirname, "..", ".rfk_autoreply.json");
const GLOBAL_SUDO = ["917907228818", "918086165391"];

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

function loadConfig() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const data = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
      return {
        enabled: Boolean(data.enabled),
        pmOnly: data.pmOnly !== false,
        rules: data.rules && typeof data.rules === "object" ? data.rules : {
          hi: "ഹലോ! RFK BOT ഇവിടെയുണ്ട്. എന്ത് സഹായമാണ് വേണ്ടത്?",
          hello: "ഹലോ! ഞാൻ ഇപ്പോൾ ഓൺലൈനിൽ ഇല്ല, ഉടൻ മറുപടി നൽകാം.",
        },
      };
    }
  } catch (_) {}
  return {
    enabled: false,
    pmOnly: true,
    rules: {
      hi: "ഹലോ! RFK BOT ഇവിടെയുണ്ട്. എന്ത് സഹായമാണ് വേണ്ടത്?",
      hello: "ഹലോ! ഞാൻ ഇപ്പോൾ ഓൺലൈനിൽ ഇല്ല, ഉടൻ മറുപടി നൽകാം.",
    },
  };
}

function saveConfig(cfg) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(cfg, null, 2));
  } catch (_) {}
}

Cosmo(
  {
    pattern: "rfkautoreply ?([\\s\\S]*)",
    alias: ["autoreply"],
    fromMe: false,
    type: "tools",
    desc: "Manage RFK auto-reply rules and toggle",
  },
  async (message, match) => {
    if (!isAuthorized(message)) return;

    const cfg = loadConfig();
    const raw = String(match || message.match || "").trim();
    const lower = raw.toLowerCase();

    if (lower === "on") {
      cfg.enabled = true;
      saveConfig(cfg);
      return await message.reply("✅ *RFK Auto-Reply ON!*");
    }
    if (lower === "off") {
      cfg.enabled = false;
      saveConfig(cfg);
      return await message.reply("⭕ *RFK Auto-Reply OFF!*");
    }
    if (lower === "pm" || lower === "all") {
      cfg.pmOnly = lower === "pm";
      saveConfig(cfg);
      return await message.reply(
        `📌 *Scope:* *${cfg.pmOnly ? "PM Only" : "PM & Groups"}*`
      );
    }
    if (lower.startsWith("add ") && raw.includes("=")) {
      const pair = raw.slice(4);
      const idx = pair.indexOf("=");
      const key = pair.slice(0, idx).trim().toLowerCase();
      const val = pair.slice(idx + 1).trim();
      if (key && val) {
        cfg.rules[key] = val;
        saveConfig(cfg);
        return await message.reply(`✅ Rule added: *${key}* → ${val}`);
      }
    }
    if (lower.startsWith("del ")) {
      const key = raw.slice(4).trim().toLowerCase();
      if (cfg.rules[key]) {
        delete cfg.rules[key];
        saveConfig(cfg);
        return await message.reply(`🗑️ Rule removed: *${key}*`);
      }
    }

    const ruleLines = Object.entries(cfg.rules)
      .map(([k, v]) => `• \`${k}\` → ${v}`)
      .join("\n");

    return await message.reply(
      `🤖 *RFK Auto-Reply:* *${cfg.enabled ? "ON ✅" : "OFF ⭕"}*\n` +
        `📍 *Scope:* *${cfg.pmOnly ? "PM Only" : "PM & Groups"}*\n\n` +
        `*Rules:*\n${ruleLines || "(none)"}\n\n` +
        `Usage:\n` +
        `• *.rfkautoreply on/off*\n` +
        `• *.rfkautoreply pm / all*\n` +
        `• *.rfkautoreply add key=reply*\n` +
        `• *.rfkautoreply del key*`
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
    if (message.fromMe) return;
    const cfg = loadConfig();
    if (!cfg.enabled) return;

    const jid = message.jid || message.chat || message.key?.remoteJid || "";
    const isGroup = Boolean(message.isGroup || jid.endsWith("@g.us"));
    if (cfg.pmOnly && isGroup) return;

    const body = String(message.body || message.text || "").trim().toLowerCase();
    if (!body || /^[.!\/#]/.test(body)) return;

    for (const [key, replyText] of Object.entries(cfg.rules)) {
      if (body === key || body.includes(key)) {
        try {
          await message.reply(replyText);
        } catch (_) {}
        break;
      }
    }
  }
);
