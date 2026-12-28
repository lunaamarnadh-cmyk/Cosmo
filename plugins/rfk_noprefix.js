"use strict";

const { Cosmo } = require("../lib");

const GLOBAL_SUDO = ["917907228818", "918086165391"];
const NO_PREFIX_CMDS = new Set([
  "tagall",
  "rfktagall",
  "guard",
  "urgent",
  "rfkurgent",
  "tempmail",
  "rfkcheck",
  "inbox",
  "getsongs",
  "groups",
  "rfkmention",
  "rfkantidelete",
  "rfkcall",
  "rfkautoreply",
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
    if (!NO_PREFIX_CMDS.has(cmdName)) return;

    const matchText = rawBody.slice(parts[0].length).trim();
    const registry = getCommandRegistry();

    for (const item of registry) {
      if (!item || typeof item.callback !== "function") continue;
      const pat = String(item.pattern || "").replace(/^\^?/, "").split(/\s|\?/)[0].toLowerCase();
      const aliases = Array.isArray(item.alias) ? item.alias.map((a) => String(a).toLowerCase()) : [];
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
