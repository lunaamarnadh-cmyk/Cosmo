'use strict';

const { Cosmo } = require('../lib');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isUrlText(str = '') {
  return /https?:\/\/[^\s]+/i.test(String(str || ''));
}

function extractUrls(text = '') {
  const matches = String(text || '').match(/https?:\/\/[^\s]+/gi);
  return matches || [];
}

async function checkBotAdmin(sock, jid) {
  try {
    const meta = await sock.groupMetadata(jid);
    const botId = sock.user?.id
      ? sock.user.id.split(':')[0] + '@s.whatsapp.net'
      : '';
    const botLid = sock.user?.lid
      ? sock.user.lid.split(':')[0] + '@lid'
      : '';
    const participants = meta?.participants || [];
    const found = participants.find(
      (p) =>
        p.id === botId ||
        p.jid === botId ||
        (botLid && (p.id === botLid || p.lid === botLid))
    );
    return Boolean(found && (found.admin === 'admin' || found.admin === 'superadmin'));
  } catch (_) {
    return false;
  }
}

function getQuotedText(msg) {
  const m = msg?.message || {};
  const ext =
    m.extendedTextMessage ||
    m.ephemeralMessage?.message?.extendedTextMessage ||
    m.viewOnceMessage?.message?.extendedTextMessage;
  const quoted = ext?.contextInfo?.quotedMessage;
  if (!quoted) return '';
  return (
    quoted.conversation ||
    quoted.extendedTextMessage?.text ||
    quoted.imageMessage?.caption ||
    quoted.videoMessage?.caption ||
    ''
  );
}

const cmds = [
  {
    pattern: 'rfkinvite',
    fromMe: true,
    type: 'group',
    desc: () => 'Get group invitation link with RFK BOT style',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      if (!jid.endsWith('@g.us')) {
        return await sock.sendMessage(jid, { text: '❌ ഇത് ഒരു ഗ്രൂപ്പിൽ മാത്രം ഉപയോഗിക്കുക!' }, { quoted: msg });
      }
      const isAdmin = await checkBotAdmin(sock, jid);
      if (!isAdmin) {
        return await sock.sendMessage(jid, { text: '_I am not admin_' }, { quoted: msg });
      }
      const code = await sock.groupInviteCode(jid);
      await sock.sendMessage(
        jid,
        {
          text:
            `╭━━━〔 ☭ *RFK BOT • GROUP* ☭ 〕━━━╮\n` +
            `┃ 🔗 *Group Invite Link:*\n` +
            `┃ https://chat.whatsapp.com/${code}\n` +
            `╰━━━━━━━━━━━━━━━━━━━━━━━━╯`,
        },
        { quoted: msg }
      );
    },
  },
  {
    pattern: 'rfkrevoke',
    fromMe: true,
    type: 'group',
    desc: () => 'Revoke group invite link',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      if (!jid.endsWith('@g.us')) {
        return await sock.sendMessage(jid, { text: '❌ ഇത് ഒരു ഗ്രൂപ്പിൽ മാത്രം ഉപയോഗിക്കുക!' }, { quoted: msg });
      }
      const isAdmin = await checkBotAdmin(sock, jid);
      if (!isAdmin) {
        return await sock.sendMessage(jid, { text: '_I am not admin_' }, { quoted: msg });
      }
      await sock.groupRevokeInvite(jid);
      await sock.sendMessage(
        jid,
        {
          text:
            `╭━━━〔 ☭ *RFK BOT • GROUP* ☭ 〕━━━╮\n` +
            `┃ 🔄 *Invite Link Revoked!*\n` +
            `╰━━━━━━━━━━━━━━━━━━━━━━━━╯`,
        },
        { quoted: msg }
      );
    },
  },
  {
    pattern: 'rfkjoin ?(.*)',
    fromMe: true,
    type: 'group',
    desc: () => 'Join a WhatsApp group or follow a channel',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const raw = String(ctx.match || '').trim() || getQuotedText(msg);
      const url = extractUrls(raw)[0];
      if (!url || !isUrlText(url)) {
        return await sock.sendMessage(jid, { text: '_Enter a valid group or channel link!_' }, { quoted: msg });
      }
      if (url.includes('whatsapp.com/channel/')) {
        try {
          const channelCode = url.split('whatsapp.com/channel/')[1].split(/[?#/]/)[0];
          const meta = await sock.newsletterMetadata('invite', channelCode);
          if (!meta?.id) {
            return await sock.sendMessage(jid, { text: '_Invalid Channel Link!_' }, { quoted: msg });
          }
          await sock.newsletterFollow(meta.id);
          return await sock.sendMessage(
            jid,
            { text: `_Followed channel: ${meta.name || meta.thread_metadata?.name?.text || meta.id}_` },
            { quoted: msg }
          );
        } catch (e) {
          return await sock.sendMessage(jid, { text: `_Failed to follow channel: ${e.message || e}_` }, { quoted: msg });
        }
      }
      if (url.includes('chat.whatsapp.com/')) {
        try {
          const groupCode = url.split('chat.whatsapp.com/')[1].split(/[?#/]/)[0];
          const res = await sock.groupAcceptInvite(groupCode);
          if (res) {
            return await sock.sendMessage(jid, { text: '_Joined!_' }, { quoted: msg });
          }
          return await sock.sendMessage(jid, { text: '_Invalid Group Link!_' }, { quoted: msg });
        } catch (e) {
          return await sock.sendMessage(jid, { text: `_Failed to join: ${e.message || e}_` }, { quoted: msg });
        }
      }
      return await sock.sendMessage(jid, { text: '_Invalid Group or Channel Link!_' }, { quoted: msg });
    },
  },
  {
    pattern: 'rfkleft',
    fromMe: true,
    type: 'group',
    desc: () => 'Leave from current group',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      if (!jid.endsWith('@g.us')) {
        return await sock.sendMessage(jid, { text: '❌ ഇത് ഒരു ഗ്രൂപ്പിൽ മാത്രം ഉപയോഗിക്കുക!' }, { quoted: msg });
      }
      await sock.sendMessage(jid, { text: '👋 *RFK BOT leaving the group...*' }, { quoted: msg });
      await sleep(500);
      await sock.groupLeave(jid);
    },
  },
  {
    pattern: 'rfkgjid ?(.*)',
    fromMe: true,
    type: 'group',
    desc: () => 'Get all group JIDs or participant JIDs',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const opt = String(ctx.match || '').trim().toLowerCase() || getQuotedText(msg).trim().toLowerCase();
      if (!jid.endsWith('@g.us') || opt === 'info') {
        const groups = await sock.groupFetchAllParticipating();
        const list = Object.values(groups || {})
          .map((g) => `• *${g.subject || 'Group'}*\n  \`${g.id}\``)
          .join('\n\n');
        return await sock.sendMessage(
          jid,
          { text: `*All Group JIDs*\n\n${list || 'No groups found'}` },
          { quoted: msg }
        );
      }
      if (opt === 'participants jid') {
        const meta = await sock.groupMetadata(jid);
        const ids = (meta.participants || []).map((u) => u.id).join('\n\n');
        return await sock.sendMessage(
          jid,
          { text: `*Group Participants JID*\n\n*Group Name:* ${meta.subject}\n\n${ids}` },
          { quoted: msg }
        );
      }
      const meta = await sock.groupMetadata(jid);
      const ids = (meta.participants || []).map((u) => u.id).join('\n');
      return await sock.sendMessage(
        jid,
        {
          text:
            `╭━━━〔 ☭ *RFK BOT • GJID* ☭ 〕━━━╮\n` +
            `┃ 📌 *Group JID:* \`${jid}\`\n` +
            `┃ 👥 *Members:* ${(meta.participants || []).length}\n` +
            `╰━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n` +
            `*Participants JIDs:*\n${ids}`,
        },
        { quoted: msg }
      );
    },
  },
  {
    pattern: 'rfkginfo ?(.*)',
    fromMe: true,
    type: 'group',
    desc: () => 'Show WhatsApp group invite info',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      let raw = String(ctx.match || '').trim() || getQuotedText(msg);
      let url = extractUrls(raw)[0];
      if (!url && jid.endsWith('@g.us')) {
        const code = await sock.groupInviteCode(jid);
        url = `https://chat.whatsapp.com/${code}`;
      }
      if (!url) {
        return await sock.sendMessage(jid, { text: '*Need Group Link*\n_Example: rfkginfo <link>_' }, { quoted: msg });
      }
      const matchCode = url.match(/chat\.whatsapp\.com\/([0-9A-Za-z]{20,24})/i);
      const inviteCode = matchCode ? matchCode[1] : null;
      if (!inviteCode) {
        return await sock.sendMessage(jid, { text: '*Invalid invite link*' }, { quoted: msg });
      }
      try {
        const info = await sock.groupGetInviteInfo(inviteCode);
        if (!info) {
          return await sock.sendMessage(jid, { text: '*Invalid invite link*' }, { quoted: msg });
        }
        const txt =
          `╭━━━〔 ☭ *RFK BOT • GINFO* ☭ 〕━━━╮\n` +
          `┃ 🆔 *ID:* ${info.id}\n` +
          `┃ 📌 *Subject:* ${info.subject}\n` +
          `┃ 👑 *Owner:* ${info.owner ? info.owner.split('@')[0] : 'unknown'}\n` +
          `┃ 👥 *Size:* ${info.size}\n` +
          `┃ 🔒 *Restrict:* ${info.restrict}\n` +
          `┃ 📢 *Announce:* ${info.announce}\n` +
          `┃ 📝 *Desc:* ${info.desc || 'None'}\n` +
          `╰━━━━━━━━━━━━━━━━━━━━━━━━╯`;
        await sock.sendMessage(jid, { text: txt }, { quoted: msg });
      } catch (e) {
        await sock.sendMessage(jid, { text: `❌ Error: ${e.message || e}` }, { quoted: msg });
      }
    },
  },
  {
    pattern: 'rfkglist',
    fromMe: true,
    type: 'group',
    desc: () => 'List pending group join requests',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      if (!jid.endsWith('@g.us')) {
        return await sock.sendMessage(jid, { text: '❌ ഇത് ഒരു ഗ്രൂപ്പിൽ മാത്രം ഉപയോഗിക്കുക!' }, { quoted: msg });
      }
      const list = await sock.groupRequestParticipantsList(jid);
      if (!list.length) {
        return await sock.sendMessage(jid, { text: '_*No pending requests*_' }, { quoted: msg });
      }
      const nums = list.map((id) => `+${id.jid.split('@')[0]}`).join('\n');
      await sock.sendMessage(jid, { text: `*Pending Requests List*\n\n${nums}` }, { quoted: msg });
    },
  },
  {
    pattern: 'rfkgapprove ?(.*)',
    fromMe: true,
    type: 'group',
    desc: () => 'Approve pending group join requests',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      if (!jid.endsWith('@g.us')) {
        return await sock.sendMessage(jid, { text: '❌ ഇത് ഒരു ഗ്രൂപ്പിൽ മാത്രം ഉപയോഗിക്കുക!' }, { quoted: msg });
      }
      if (!(await checkBotAdmin(sock, jid))) {
        return await sock.sendMessage(jid, { text: '_I am not an admin_' }, { quoted: msg });
      }
      const match = String(ctx.match || '').trim();
      if (!match) {
        return await sock.sendMessage(
          jid,
          { text: '_Provide a match, e.g., rfkgapprove all or rfkgapprove 917025673121_' },
          { quoted: msg }
        );
      }
      const pending = await sock.groupRequestParticipantsList(jid);
      if (!pending.length) {
        return await sock.sendMessage(jid, { text: '_*No pending requests*_' }, { quoted: msg });
      }
      const pendingJids = pending.map((x) => x.jid);
      const targets =
        match === 'all'
          ? pendingJids
          : match
              .split(',')
              .map((n) => n.trim().replace(/\+/g, '').replace(/\s/g, '') + '@s.whatsapp.net')
              .filter((id) => id !== '@s.whatsapp.net');

      for (const targetJid of targets) {
        if (!pendingJids.includes(targetJid)) {
          return await sock.sendMessage(
            jid,
            { text: `_*+${targetJid.split('@')[0]} is not in pending list*_` },
            { quoted: msg }
          );
        }
        await sock.groupRequestParticipantsUpdate(jid, [targetJid], 'approve');
        await sleep(800);
      }
      await sock.sendMessage(
        jid,
        { text: match === 'all' ? '_*Approved all*_' : '_*Approved selected members*_' },
        { quoted: msg }
      );
    },
  },
  {
    pattern: 'rfkgreject ?(.*)',
    fromMe: true,
    type: 'group',
    desc: () => 'Reject pending group join requests',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      if (!jid.endsWith('@g.us')) {
        return await sock.sendMessage(jid, { text: '❌ ഇത് ഒരു ഗ്രൂപ്പിൽ മാത്രം ഉപയോഗിക്കുക!' }, { quoted: msg });
      }
      if (!(await checkBotAdmin(sock, jid))) {
        return await sock.sendMessage(jid, { text: '_I am not an admin_' }, { quoted: msg });
      }
      const match = String(ctx.match || '').trim();
      if (!match) {
        return await sock.sendMessage(
          jid,
          { text: '_Provide a match, e.g., rfkgreject all or rfkgreject 917025673121_' },
          { quoted: msg }
        );
      }
      const pending = await sock.groupRequestParticipantsList(jid);
      if (!pending.length) {
        return await sock.sendMessage(jid, { text: '_*No pending requests*_' }, { quoted: msg });
      }
      const pendingJids = pending.map((x) => x.jid);
      const targets =
        match === 'all'
          ? pendingJids
          : match
              .split(',')
              .map((n) => n.trim().replace(/\+/g, '').replace(/\s/g, '') + '@s.whatsapp.net')
              .filter((id) => id !== '@s.whatsapp.net');

      for (const targetJid of targets) {
        if (!pendingJids.includes(targetJid)) {
          return await sock.sendMessage(
            jid,
            { text: `_*+${targetJid.split('@')[0]} is not in pending list*_` },
            { quoted: msg }
          );
        }
        await sock.groupRequestParticipantsUpdate(jid, [targetJid], 'reject');
        await sleep(800);
      }
      await sock.sendMessage(
        jid,
        { text: match === 'all' ? '_*Rejected all*_' : '_*Rejected selected members*_' },
        { quoted: msg }
      );
    },
  },
];

for (const c of cmds) {
  Cosmo(
    {
      pattern: c.pattern,
      fromMe: c.fromMe,
      type: c.type,
      desc: c.desc,
    },
    c.execute
  );
}

module.exports = cmds;
