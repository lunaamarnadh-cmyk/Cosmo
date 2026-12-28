"use strict";

<<<<<<< HEAD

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
=======
const fs = require("fs");
const path = require("path");
const { Cosmo } = require("../lib");
>>>>>>> upstream/main

const DB_PATH = path.join(__dirname, "..", ".rfk_anti_owner_kick.json");
const OWNER_NUMBERS = ["918086165391", "917907228818"];

function loadConfig() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const data = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
      return {
        enabled: data.enabled !== false,
        bannedByGroup: data.bannedByGroup || {},
      };
    }
  } catch (_) {}
  return { enabled: true, bannedByGroup: {} };
}

function saveConfig(cfg) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(cfg, null, 2));
  } catch (_) {}
}

function cleanNum(jid) {
  return String(jid || "").split(":")[0].split("@")[0].replace(/\D/g, "");
}

function isProtectedOwner(jid) {
  const num = cleanNum(jid);
  if (!num) return false;
  return OWNER_NUMBERS.some((o) => num === o || num.endsWith(o) || o.endsWith(num));
}

function attachAntiOwnerKickListener(sock) {
  if (!sock || !sock.ev || sock._rfkAntiOwnerKickAttached) return;
  sock._rfkAntiOwnerKickAttached = true;

  sock.ev.on("group-participants.update", async (update) => {
    try {
      const cfg = loadConfig();
      if (!cfg.enabled) return;

      const { id: groupJid, participants, action, author } = update || {};
      if (!groupJid || !groupJid.endsWith("@g.us") || !Array.isArray(participants)) return;

      const botNum = cleanNum(sock.user?.id);
      const botLidNum = cleanNum(sock.user?.lid);
      const authorNum = cleanNum(author);

      let botIsAdmin = false;
      try {
        const meta = await sock.groupMetadata(groupJid);
        botIsAdmin = (meta.participants || []).some((p) => {
          const pNum = cleanNum(p.id || p.jid);
          const pLidNum = cleanNum(p.lid);
          return (
            (pNum === botNum ||
              (botLidNum && (pNum === botLidNum || pLidNum === botLidNum))) &&
            (p.admin === "admin" || p.admin === "superadmin")
          );
        });
      } catch (_) {}

      if (!botIsAdmin) return;

      if (action === "add") {
        const bannedList = cfg.bannedByGroup[groupJid] || [];
        if (bannedList.length === 0) return;

        if (isProtectedOwner(author)) {
          const reAddedNums = participants.map((p) => cleanNum(p));
          cfg.bannedByGroup[groupJid] = bannedList.filter((n) => !reAddedNums.includes(n));
          saveConfig(cfg);
          return;
        }

        const intruders = participants.filter((p) => bannedList.includes(cleanNum(p)));
        if (intruders.length > 0) {
          try {
            await sock.groupParticipantsUpdate(groupJid, intruders, "remove");
            const tags = intruders.map((u) => `@${cleanNum(u)}`);
            await sock.sendMessage(groupJid, {
              text:
                `🚫 *RE-ADD BLOCKED!*\n\n` +
                `${tags.join(", ")} is permanently banned from this group for removing the *Bot Owner* and has been removed again!`,
              mentions: intruders,
            });
          } catch (_) {}
        }
        return;
      }

      if (action === "remove") {
        const removedOwners = participants.filter((p) => isProtectedOwner(p));
        if (removedOwners.length === 0) return;

        if (!authorNum) return;
        if (authorNum === botNum || (botLidNum && authorNum === botLidNum)) return;
        if (isProtectedOwner(author)) return;

        if (!cfg.bannedByGroup[groupJid]) cfg.bannedByGroup[groupJid] = [];
        if (!cfg.bannedByGroup[groupJid].includes(authorNum)) {
          cfg.bannedByGroup[groupJid].push(authorNum);
          saveConfig(cfg);
        }

        try {
          await sock.sendMessage(groupJid, {
            text:
              `🚨 *ANTI-OWNER KICK TRIGGERED!*\n\n` +
              `⚠️ @${authorNum} removed the *Bot Owner*!\n` +
              `⚡ *Action:* Removing & banning @${authorNum} from re-joining, and restoring the Owner...`,
            mentions: [author, ...removedOwners].filter(Boolean),
          });
        } catch (_) {}

        try {
          if (author) {
            await sock.groupParticipantsUpdate(groupJid, [author], "remove");
          }
        } catch (_) {}

        for (const ownerJid of removedOwners) {
          try {
            const addRes = await sock.groupParticipantsUpdate(groupJid, [ownerJid], "add");
            const status = Array.isArray(addRes) ? String(addRes[0]?.status || "") : "";

            if (status === "403" || status === "408" || status === "409") {
              const code = await sock.groupInviteCode(groupJid);
              await sock.sendMessage(ownerJid, {
                text:
                  `🛡️ *ANTI-OWNER KICK PROTECTION*\n\n` +
                  `Someone (@${authorNum}) removed you from a group, so I kicked and banned them from re-adding! ✅\n` +
                  `Your privacy settings prevented auto-adding, so here is your invite link back:\n` +
                  `https://chat.whatsapp.com/${code}`,
              });
            }
          } catch (_) {
            try {
              const code = await sock.groupInviteCode(groupJid);
              await sock.sendMessage(ownerJid, {
                text:
                  `🛡️ *ANTI-OWNER KICK PROTECTION*\n\n` +
                  `Someone (@${authorNum}) removed you from a group, so I kicked and banned them! ✅\n` +
                  `Rejoin here: https://chat.whatsapp.com/${code}`,
              });
            } catch (_) {}
          }
        }
      }
    } catch (_) {}
  });
}

async function runAntiOwnerKick(ctx) {
  const { sock, msg, jid } = ctx;
  attachAntiOwnerKickListener(sock);
  const send = (t) => sock.sendMessage(jid, { text: t }, { quoted: msg });

  const senderNum = cleanNum(ctx.sender || msg.key?.participant || msg.key?.remoteJid);
  const allowed = Boolean(ctx.isOwner || ctx.fromMe || isProtectedOwner(senderNum));
  if (!allowed) return send("❌ *This command is only for the Bot Owner!*");

  const raw = String(
    ctx.body ||
      msg.message?.conversation ||
      msg.message?.extendedTextMessage?.text ||
      ""
  ).trim();
  const parts = raw.split(/\s+/);
  const cmdName = (parts[0] || "").replace(/^[.!\/#]/, "").toLowerCase();
  const arg = String(parts[1] || ctx.match || "").trim().toLowerCase();

  const cfg = loadConfig();

  if (cmdName === "unbanattacker") {
    if (!jid.endsWith("@g.us")) return send("❌ *Use this command inside the group!*");
    const targetNum = cleanNum(arg);
    if (!targetNum) return send("📌 *Usage:* `unbanattacker 919876543210`");

    const list = cfg.bannedByGroup[jid] || [];
    if (!list.includes(targetNum)) {
      return send(`ℹ️ *${targetNum} is not in this group's ban list.*`);
    }
    cfg.bannedByGroup[jid] = list.filter((n) => n !== targetNum);
    saveConfig(cfg);
    return send(`✅ *${targetNum} has been unbanned and can now be added back to this group!*`);
  }

  if (arg === "on") {
    cfg.enabled = true;
    saveConfig(cfg);
    return send("✅ *Anti-Owner Kick & Re-Add Ban ENABLED!*");
  }
  if (arg === "off") {
    cfg.enabled = false;
    saveConfig(cfg);
    return send("⭕ *Anti-Owner Kick Protection DISABLED!*");
  }

  const st = cfg.enabled ? "ON ✅" : "OFF ⭕";
  const bannedCount = (cfg.bannedByGroup[jid] || []).length;
  return send(
    `🛡️ *Anti-Owner Kick Status:* ${st}\n` +
      `🚫 *Banned Attackers in this group:* ${bannedCount}\n\n` +
      `• *Usage:* \`antiownerkick on\` / \`off\`\n` +
      `• *Unban:* \`unbanattacker <number>\``
  );
}

const cmds = [
  {
    pattern: "antiownerkick ?(.*)",
    alias: ["aok", "ownerprotect"],
    fromMe: false,
    type: "owner",
    desc: () => "Kick & ban anyone who removes a Bot Owner from re-adding",
    execute: runAntiOwnerKick,
  },
  {
    pattern: "unbanattacker ?(.*)",
    fromMe: false,
    type: "owner",
    desc: () => "Unban a previously banned owner-attacker in a group",
    execute: runAntiOwnerKick,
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
module.exports.attachAntiOwnerKickListener = attachAntiOwnerKickListener;
