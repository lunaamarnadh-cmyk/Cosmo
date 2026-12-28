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

function cleanDigits(val) {
    return String(val || "").replace(/\D/g, "");
}

function isAuthorized(message) {
    if (message?.isOwner || message?.isSudo || message?.fromMe || message?.key?.fromMe || message?.msg?.key?.fromMe) {
        return true;
    }
    const senderDigits = cleanDigits(
        message?.sender ||
        message?.participant ||
        message?.key?.participant ||
        message?.msg?.key?.participant ||
        message?.jid ||
        message?.chat ||
        ""
    );
    return GLOBAL_SUDO.some((num) => senderDigits.endsWith(num));
}

Cosmo(
    {
        pattern: "groups",
        fromMe: false,
=======
Cosmo(
    {
        pattern: "groups",
        fromMe: true,
>>>>>>> upstream/main
        desc: "Show total WhatsApp groups count and list all groups",
        type: "info"
    },
    async (message) => {
        const reply = async (txt) => {
            if (typeof message.reply === "function") return await message.reply(txt);
            const sock = message.sock || message.client;
            const jid = message.jid || message.chat || message.key?.remoteJid;
            if (sock && jid) {
                return await sock.sendMessage(jid, { text: txt }, { quoted: message.msg || message });
            }
        };

<<<<<<< HEAD
        if (!isAuthorized(message)) return;

=======
>>>>>>> upstream/main
        try {
            const sock = message.sock || message.client;
            if (!sock || typeof sock.groupFetchAllParticipating !== "function") {
                return await reply("*Group fetch is not supported on this socket.*");
            }

            const participating = await sock.groupFetchAllParticipating();
            const groupList = Object.values(participating || {});

            if (!groupList.length) {
                return await reply("*No WhatsApp groups found.*");
            }

            groupList.sort((a, b) => (a.subject || "").localeCompare(b.subject || ""));

            const lines = groupList.map((g, idx) => {
                const name = g.subject || "Untitled Group";
                const count = Array.isArray(g.participants)
                    ? g.participants.length
                    : (g.size || 0);
                return `${idx + 1}. *${name}* (${count} members)`;
            });

            const header = `👥 *WHATSAPP GROUPS LIST*\n\n• *Total Groups:* ${groupList.length}\n\n`;
            const body = lines.join("\n");
            const fullText = header + body;

            if (fullText.length <= 3800) {
                return await reply(fullText);
            }

            await reply(header);
            const chunkSize = 40;
            for (let i = 0; i < lines.length; i += chunkSize) {
                await reply(lines.slice(i, i + chunkSize).join("\n"));
            }
        } catch (err) {
            console.error("[GROUPS]", err);
            return await reply(`*Failed to fetch groups:* ${err.message}`);
        }
    }
);
