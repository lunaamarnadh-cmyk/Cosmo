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
const userMailBox = new Map();

function cleanDigits(val) {
  return String(val || "").replace(/\D/g, "");
}

function isAuthorized(ctx) {
  if (ctx?.isOwner || ctx?.isSudo || ctx?.msg?.key?.fromMe) return true;
  const senderDigits = cleanDigits(
    ctx?.sender || ctx?.msg?.key?.participant || ctx?.jid || ""
  );
  return GLOBAL_SUDO.some((n) => senderDigits.endsWith(n));
}

async function fetchJson(url, ms = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function createTempMail(senderKey) {
  const data = await fetchJson(
    "https://www.1secmail.com/api/v1/?action=genRandomMailbox&count=1"
  );
  const email = Array.isArray(data) ? data[0] : null;
  if (!email || !email.includes("@")) {
    throw new Error("Could not generate temp email");
  }
  const [login, domain] = email.split("@");
  const entry = { email, login, domain, createdAt: Date.now() };
  userMailBox.set(senderKey, entry);
  return entry;
}

async function checkInbox(entry) {
  const url = `https://www.1secmail.com/api/v1/?action=getMessages&login=${encodeURIComponent(
    entry.login
  )}&domain=${encodeURIComponent(entry.domain)}`;
  const msgs = await fetchJson(url);
  return Array.isArray(msgs) ? msgs : [];
}

async function readMessage(entry, id) {
  const url = `https://www.1secmail.com/api/v1/?action=readMessage&login=${encodeURIComponent(
    entry.login
  )}&domain=${encodeURIComponent(entry.domain)}&id=${encodeURIComponent(id)}`;
  return await fetchJson(url);
}

const cmds = [
  {
    pattern: "tempmail",
    alias: ["tmail", "fakemail"],
    fromMe: false,
    type: "tools",
    desc: () => "Generate a temporary email address",
    async execute(ctx) {
      if (!isAuthorized(ctx)) return;
      const { sock, msg, jid } = ctx;
      const senderKey = ctx.sender || msg.key?.participant || jid;
      try {
        const entry = await createTempMail(senderKey);
        await sock.sendMessage(
          jid,
          {
            text:
              `╭━━━〔 ☭ *RFK BOT • TEMP MAIL* ☭ 〕━━━╮\n` +
              `┃ 📧 *Email:* ${entry.email}\n` +
              `┃ 📥 *Inbox:* .inbox\n` +
              `┃ 📖 *Read:* .readmail <id>\n` +
              `╰━━━━━━━━━━━━━━━━━━━━━━━━━╯`,
          },
          { quoted: msg }
        );
      } catch (err) {
        await sock.sendMessage(
          jid,
          { text: `❌ Temp mail create failed: ${err.message}` },
          { quoted: msg }
        );
      }
    },
  },
  {
    pattern: "inbox",
    alias: ["mailinbox", "checkmail"],
    fromMe: false,
    type: "tools",
    desc: () => "Check messages in your generated temp mail inbox",
    async execute(ctx) {
      if (!isAuthorized(ctx)) return;
      const { sock, msg, jid } = ctx;
      const senderKey = ctx.sender || msg.key?.participant || jid;
      const entry = userMailBox.get(senderKey);
      if (!entry) {
        return sock.sendMessage(
          jid,
          { text: "ℹ️ ആദ്യം *.tempmail* അയച്ച് ഒരു ഇമെയിൽ ഉണ്ടാക്കുക." },
          { quoted: msg }
        );
      }
      try {
        const msgs = await checkInbox(entry);
        if (!msgs.length) {
          return sock.sendMessage(
            jid,
            { text: `📭 *${entry.email}* inbox is empty.` },
            { quoted: msg }
          );
        }
        const lines = msgs.slice(0, 8).map(
          (m) => `• *ID:* ${m.id} | *From:* ${m.from}\n  *Subject:* ${m.subject || "(no subject)"}`
        );
        await sock.sendMessage(
          jid,
          {
            text: `📥 *Inbox (${entry.email})*\n\n${lines.join("\n\n")}\n\nUse *.readmail <id>*`,
          },
          { quoted: msg }
        );
      } catch (err) {
        await sock.sendMessage(
          jid,
          { text: `❌ Inbox check failed: ${err.message}` },
          { quoted: msg }
        );
      }
    },
  },
  {
    pattern: "readmail ?(.*)",
    alias: ["openmail"],
    fromMe: false,
    type: "tools",
    desc: () => "Read a temp mail message by ID",
    async execute(ctx) {
      if (!isAuthorized(ctx)) return;
      const { sock, msg, jid } = ctx;
      const senderKey = ctx.sender || msg.key?.participant || jid;
      const entry = userMailBox.get(senderKey);
      const id = String(ctx.match || "").trim();
      if (!entry || !id) {
        return sock.sendMessage(
          jid,
          { text: "📌 Usage: *.readmail <id>* (after *.tempmail*)" },
          { quoted: msg }
        );
      }
      try {
        const mail = await readMessage(entry, id);
        const body = (mail.textBody || mail.body || "").slice(0, 1500);
        await sock.sendMessage(
          jid,
          {
            text:
              `✉️ *From:* ${mail.from}\n` +
              `📌 *Subject:* ${mail.subject || "(no subject)"}\n\n` +
              `${body || "(empty body)"}`,
          },
          { quoted: msg }
        );
      } catch (err) {
        await sock.sendMessage(
          jid,
          { text: `❌ Read failed: ${err.message}` },
          { quoted: msg }
        );
      }
    },
  },
];

for (const c of cmds) {
  Cosmo(
    {
      pattern: c.pattern,
      alias: c.alias,
      fromMe: c.fromMe,
      type: c.type,
      desc: c.desc,
    },
    c.execute
  );
}

module.exports = cmds;
