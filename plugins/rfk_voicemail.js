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
}

Cosmo(
  {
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
    );
  }
);

module.exports = { attachVoicemailListener };
