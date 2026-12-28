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
const SKIP_FIRST_WORDS = new Set([
  "ok", "okay", "hi", "hello", "hey", "hmm", "hmmm", "bye", "thanks", "thank",
  "yes", "no", "lol", "gm", "gn", "good", "morning", "night", "nice", "bro",
]);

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

function getCommandRegistry() {
  const candidates = [
    global.commands,
    global.Cmds,
    global.plugins,
    global.COSMO_CMDS,
  ];
  for (const c of candidates) {
    if (Array.isArray(c) && c.length) return c;
    if (c instanceof Map && c.size) return Array.from(c.values());
  }
  return [];
}

function extractPatternName(item) {
  if (!item) return "";
  if (typeof item.pattern === "string") {
    return item.pattern.replace(/^\^?/, "").split(/\s|\?|\(/)[0].toLowerCase();
  }
  if (item.pattern instanceof RegExp) {
    return item.pattern.source.replace(/^\^?/, "").split(/\s|\?|\(/)[0].toLowerCase();
  }
  return "";
}

Cosmo(
  {
    on: "text",
    fromMe: false,
    dontAddCommandList: true,
  },
  async (message) => {
    if (!isAuthorized(message)) return;

    const rawBody = String(
      message.body ||
        message.text ||
        message.message?.conversation ||
        message.message?.extendedTextMessage?.text ||
        ""
    ).trim();

    if (!rawBody) return;
    // ഇതിനകം പ്രിഫിക്സ് ഉള്ള കമാൻഡുകൾ ഒഴിവാക്കുന്നു (ഡബിൾ എക്സിക്യൂഷൻ തടയാൻ)
    if (/^[.!\/#]/.test(rawBody)) return;

    const parts = rawBody.split(/\s+/);
    const cmdName = (parts[0] || "").toLowerCase();
    if (!cmdName || SKIP_FIRST_WORDS.has(cmdName)) return;

    const matchText = rawBody.slice(parts[0].length).trim();
    const registry = getCommandRegistry();

    for (const item of registry) {
      if (!item || typeof item.callback !== "function") continue;
      if (item.on) continue;

      const pat = extractPatternName(item);
      const aliases = Array.isArray(item.alias)
        ? item.alias.map((a) => String(a).toLowerCase())
        : [];

      if (pat === cmdName || aliases.includes(cmdName)) {
        try {
          message.match = matchText;
          await item.callback(message, matchText);
        } catch (_) {}
        return;
      }
    }
  }
);
