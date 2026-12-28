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
const warnMap = new Map();

function cleanDigits(val) {
  return String(val || "").split(":")[0].split("@")[0].replace(/\D/g, "");
}

function toJid(val) {
  const num = cleanDigits(val);
  return num ? `${num}@s.whatsapp.net` : "";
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

function getTargetUsers(message, match = "") {
  const m = message?.msg?.message || message?.message || {};
  const ctx =
    m.extendedTextMessage?.contextInfo ||
    m.imageMessage?.contextInfo ||
    m.videoMessage?.contextInfo ||
    m.ephemeralMessage?.message?.extendedTextMessage?.contextInfo ||
    {};

  const targets = [];
  if (Array.isArray(ctx.mentionedJid) && ctx.mentionedJid.length) {
    targets.push(...ctx.mentionedJid.map(toJid).filter(Boolean));
  }
  if (!targets.length && ctx.participant) {
    const q = toJid(ctx.participant);
    if (q) targets.push(q);
  }
  if (!targets.length && match) {
    const num = cleanDigits(match);
    if (num.length >= 7) targets.push(`${num}@s.whatsapp.net`);
  }
  return [...new Set(targets)];
}

async function getGroupRoles(sock, groupJid, senderJid) {
  const meta = await sock.groupMetadata(groupJid);
  const participants = Array.isArray(meta?.participants) ? meta.participants : [];
  const botNum = cleanDigits(sock.user?.id || "");
  const senderNum = cleanDigits(senderJid);

  const isBotAdmin = participants.some(
    (p) => cleanDigits(p.id) === botNum && Boolean(p.admin)
  );
  const isSenderAdmin = participants.some(
    (p) => cleanDigits(p.id) === senderNum && Boolean(p.admin)
  );
  const isUserAdmin = (jid) => {
    const n = cleanDigits(jid);
    return participants.some((p) => cleanDigits(p.id) === n && Boolean(p.admin));
  };

  return { meta, participants, botNum, isBotAdmin, isSenderAdmin, isUserAdmin };
}

// 1. ADD
Cosmo(
  {
    pattern: "add ?([\\s\\S]*)",
    fromMe: false,
    type: "group",
    desc: "Add a person to the group",
  },
  async (message, match) => {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (!sock || !String(jid).endsWith("@g.us")) {
      return await message.reply("_This command only works in groups._");
    }

    const sender = message.sender || message.participant || message.key?.participant || "";
    const { isBotAdmin, isSenderAdmin } = await getGroupRoles(sock, jid, sender);
    if (!isSenderAdmin && !isAuthorized(message)) return;
    if (!isBotAdmin) return await message.reply("_I'm not admin_");

    const targets = getTargetUsers(message, match);
    if (!targets.length) {
      return await message.reply("_Reply to user or provide number_\n*Example:* .add 919876543210");
    }

    const user = targets[0];
    const check = await sock.onWhatsApp(user);
    if (!check?.length || !check[0].exists) {
      return await message.reply("_*User not found on WhatsApp*_");
    }

    const res = await sock.groupParticipantsUpdate(jid, [user], "add");
    const status = String(res?.[0]?.status || "");
    const num = cleanDigits(user);

    if (status === "200") {
      return await sock.sendMessage(jid, { text: `@${num}, added to the group.`, mentions: [user] });
    }
    if (status === "409") {
      return await sock.sendMessage(jid, { text: `@${num} is already in the group.`, mentions: [user] });
    }
    if (status === "403" || status === "408") {
      const code = await sock.groupInviteCode(jid);
      await sock.sendMessage(user, { text: `https://chat.whatsapp.com/${code}` });
      return await sock.sendMessage(jid, {
        text: `_Couldn't add @${num}. Invite link sent!_`,
        mentions: [user],
      });
    }
    if (status === "401") {
      return await sock.sendMessage(jid, {
        text: `_Couldn't add @${num} because they blocked the bot._`,
        mentions: [user],
      });
    }
    return await message.reply(`_Status: ${status || "unknown"}_`);
  }
);

// 2. KICK
Cosmo(
  {
    pattern: "kick ?([\\s\\S]*)",
    fromMe: false,
    type: "group",
    desc: "Kick a member (or kick all) from the group",
  },
  async (message, match) => {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (!sock || !String(jid).endsWith("@g.us")) {
      return await message.reply("_This command only works in groups._");
    }

    const sender = message.sender || message.participant || message.key?.participant || "";
    const { participants, botNum, isBotAdmin, isSenderAdmin, isUserAdmin } = await getGroupRoles(sock, jid, sender);
    if (!isSenderAdmin && !isAuthorized(message)) return;
    if (!isBotAdmin) return await message.reply("_I'm not admin_");

    const arg = String(match || message.match || "").trim().toLowerCase();
    let users = getTargetUsers(message, "");
    const kickAll = !users.length && arg === "all";

    if (!users.length && !kickAll) {
      return await message.reply("_Reply to someone / mention_\n*Example:* .kick @user or .kick all");
    }

    if (kickAll) {
      users = participants
        .filter((p) => cleanDigits(p.id) !== botNum && !p.admin)
        .map((p) => toJid(p.id))
        .filter(Boolean);
      if (!users.length) return await message.reply("_No non-admin members to kick_");
    }

    for (const user of users) {
      if (isUserAdmin(user) || GLOBAL_SUDO.includes(cleanDigits(user))) {
        await sock.sendMessage(jid, {
          text: `_Protected/Admin: @${cleanDigits(user)}_`,
          mentions: [user],
        });
        continue;
      }
      await sock.groupParticipantsUpdate(jid, [user], "remove");
      await sock.sendMessage(jid, {
        text: `_@${cleanDigits(user)} kicked successfully_`,
        mentions: [user],
      });
    }
  }
);

// 3. PROMOTE
Cosmo(
  {
    pattern: "promote ?([\\s\\S]*)",
    fromMe: false,
    type: "group",
    desc: "Promote a member to admin",
  },
  async (message) => {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (!sock || !String(jid).endsWith("@g.us")) return;

    const sender = message.sender || message.participant || message.key?.participant || "";
    const { isBotAdmin, isSenderAdmin, isUserAdmin } = await getGroupRoles(sock, jid, sender);
    if (!isSenderAdmin && !isAuthorized(message)) return;
    if (!isBotAdmin) return await message.reply("_I'm not admin_");

    const users = getTargetUsers(message, "");
    if (!users.length) return await message.reply("_Reply to someone/mention_\n*Example:* .promote @user");

    for (const user of users) {
      if (isUserAdmin(user)) {
        await sock.sendMessage(jid, { text: `_@${cleanDigits(user)} is already admin_`, mentions: [user] });
        continue;
      }
      await sock.groupParticipantsUpdate(jid, [user], "promote");
      await sock.sendMessage(jid, { text: `_@${cleanDigits(user)} promoted as admin_`, mentions: [user] });
    }
  }
);

// 4. DEMOTE
Cosmo(
  {
    pattern: "demote ?([\\s\\S]*)",
    fromMe: false,
    type: "group",
    desc: "Demote an admin",
  },
  async (message) => {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (!sock || !String(jid).endsWith("@g.us")) return;

    const sender = message.sender || message.participant || message.key?.participant || "";
    const { isBotAdmin, isSenderAdmin, isUserAdmin } = await getGroupRoles(sock, jid, sender);
    if (!isSenderAdmin && !isAuthorized(message)) return;
    if (!isBotAdmin) return await message.reply("_I'm not admin_");

    const users = getTargetUsers(message, "");
    if (!users.length) return await message.reply("_Reply to someone/mention_\n*Example:* .demote @user");

    for (const user of users) {
      if (!isUserAdmin(user)) {
        await sock.sendMessage(jid, { text: `_@${cleanDigits(user)} is not an admin_`, mentions: [user] });
        continue;
      }
      await sock.groupParticipantsUpdate(jid, [user], "demote");
      await sock.sendMessage(jid, { text: `_@${cleanDigits(user)} demoted from admin_`, mentions: [user] });
    }
  }
);

// 5. WARN (3 warns = kick)
Cosmo(
  {
    pattern: "warn ?([\\s\\S]*)",
    fromMe: false,
    type: "group",
    desc: "Warn a user (auto-kick on 3 warns)",
  },
  async (message, match) => {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (!sock || !String(jid).endsWith("@g.us")) return;

    const sender = message.sender || message.participant || message.key?.participant || "";
    const { isBotAdmin, isSenderAdmin, isUserAdmin } = await getGroupRoles(sock, jid, sender);
    if (!isSenderAdmin && !isAuthorized(message)) return;
    if (!isBotAdmin) return await message.reply("_I'm not admin_");

    const users = getTargetUsers(message, "");
    if (!users.length) {
      return await message.reply("_Reply to someone/mention_\n*Example:* .warn @user or .warn reset");
    }

    const arg = String(match || message.match || "").trim().toLowerCase();
    for (const user of users) {
      const key = `${jid}:${cleanDigits(user)}`;
      if (arg === "reset") {
        warnMap.delete(key);
        await sock.sendMessage(jid, { text: `_Warns reset for @${cleanDigits(user)}_`, mentions: [user] });
        continue;
      }
      if (isUserAdmin(user) || GLOBAL_SUDO.includes(cleanDigits(user))) {
        await sock.sendMessage(jid, { text: `_Protected/Admin: @${cleanDigits(user)}_`, mentions: [user] });
        continue;
      }
      const count = (warnMap.get(key) || 0) + 1;
      if (count >= 3) {
        warnMap.delete(key);
        await sock.groupParticipantsUpdate(jid, [user], "remove");
        await sock.sendMessage(jid, {
          text: `_@${cleanDigits(user)} reached 3/3 warnings and was kicked!_`,
          mentions: [user],
        });
      } else {
        warnMap.set(key, count);
        await sock.sendMessage(jid, {
          text: `⚠️ *@${cleanDigits(user)} warned! (${count}/3)*`,
          mentions: [user],
        });
      }
    }
  }
);

// 6. CREATE GROUP
Cosmo(
  {
    pattern: "create ?([\\s\\S]*)",
    fromMe: false,
    type: "group",
    desc: "Create a group with replied/mentioned user",
  },
  async (message, match) => {
    if (!isAuthorized(message)) return;
    const sock = message.sock || message.client;
    const targets = getTargetUsers(message, "");
    if (!targets.length) {
      return await message.reply("*To create group with someone*\n_Example: .create GroupName (reply/mention)_");
    }
    const gName = String(match || message.match || "").trim() || "RFK GROUP";
    const sender = toJid(message.sender || message.key?.participant || "");
    const members = [...new Set([targets[0], sender].filter(Boolean))];
    await sock.groupCreate(gName, members);
    return await message.reply(`_Group *${gName}* successfully created!_`);
  }
);
