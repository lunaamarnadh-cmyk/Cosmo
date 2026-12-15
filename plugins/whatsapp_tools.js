'use strict';

const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { Cosmo } = require('../lib');

const commands = [
  {
    pattern: 'block ?(.*)',
    fromMe: true,
    desc: () => 'Block a user on WhatsApp',
    type: 'whatsapp',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const sendReply = async (text, extra = {}) =>
        await sock.sendMessage(jid, { text, ...extra }, { quoted: msg });

      const target =
        msg.message?.extendedTextMessage?.contextInfo?.participant ||
        msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] ||
        (jid.endsWith('@s.whatsapp.net') ? jid : null);

      if (!target) {
        return await sendReply(
          '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ ബ്ലോക്ക് ചെയ്യേണ്ട ആളുടെ ചാറ്റിലോ മെസ്സേജിന് റിപ്ലൈ ആയോ `.block` നൽകുക!\n╰━━━━━━━━━━━━━━━━━━╯'
        );
      }
      await sock.updateBlockStatus(target, 'block');
      await sendReply(
        `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ 🚫 @${target.split('@')[0]} ബ്ലോക്ക് ചെയ്തു!\n╰━━━━━━━━━━━━━━━━━━╯`,
        { mentions: [target] }
      );
    },
  },
  {
    pattern: 'unblock ?(.*)',
    fromMe: true,
    desc: () => 'Unblock a user on WhatsApp',
    type: 'whatsapp',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const sendReply = async (text, extra = {}) =>
        await sock.sendMessage(jid, { text, ...extra }, { quoted: msg });

      const rawText = String(ctx.match || ctx.text || '').trim();
      const num = rawText.replace(/[^0-9]/g, '');
      const target = num
        ? `${num}@s.whatsapp.net`
        : msg.message?.extendedTextMessage?.contextInfo?.participant ||
          (jid.endsWith('@s.whatsapp.net') ? jid : null);

      if (!target) {
        return await sendReply(
          '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ അൺബ്ലോക്ക് ചെയ്യേണ്ട നമ്പർ നൽകുക (ഉദാ: `.unblock 919876543210`)\n╰━━━━━━━━━━━━━━━━━━╯'
        );
      }
      await sock.updateBlockStatus(target, 'unblock');
      await sendReply(
        `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ✅ @${target.split('@')[0]} അൺബ്ലോക്ക് ചെയ്തു!\n╰━━━━━━━━━━━━━━━━━━╯`,
        { mentions: [target] }
      );
    },
  },
  {
    pattern: 'pp ?(.*)',
    fromMe: true,
    desc: () => 'Update bot WhatsApp profile picture',
    type: 'whatsapp',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const sendReply = async (text) =>
        await sock.sendMessage(jid, { text }, { quoted: msg });

      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const img = quoted?.imageMessage || msg.message?.imageMessage;
      if (!img) {
        return await sendReply(
          '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ *പ്രൊഫൈൽ ഫോട്ടോ ആക്കേണ്ട ചിത്രത്തിന് റിപ്ലൈ ആയി `.pp` എന്ന് അയക്കുക!*\n╰━━━━━━━━━━━━━━━━━━╯'
        );
      }

      const stream = await downloadContentFromMessage(img, 'image');
      const chunks = [];
      for await (const c of stream) chunks.push(c);
      const myJid = sock.user.id.split(':')[0] + '@s.whatsapp.net';
      await sock.updateProfilePicture(myJid, Buffer.concat(chunks));
      await sendReply(
        '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ✅ *ബോട്ടിന്റെ പ്രൊഫൈൽ ഫോട്ടോ അപ്‌ഡേറ്റ് ചെയ്തു!*\n╰━━━━━━━━━━━━━━━━━━╯'
      );
    },
  },
  {
    pattern: 'setname ?(.*)',
    fromMe: true,
    desc: () => 'Change WhatsApp profile name',
    type: 'whatsapp',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const text = String(ctx.match || ctx.text || '').trim();
      if (!text) return;
      await sock.updateProfileName(text);
      await sock.sendMessage(
        jid,
        { text: `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ✅ വാട്‌സാപ്പ് പേര് *${text}* എന്നാക്കി മാറ്റി!\n╰━━━━━━━━━━━━━━━━━━╯` },
        { quoted: msg }
      );
    },
  },
  {
    pattern: 'setbio ?(.*)',
    fromMe: true,
    desc: () => 'Change WhatsApp profile About/Bio',
    type: 'whatsapp',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const text = String(ctx.match || ctx.text || '').trim();
      if (!text) return;
      await sock.updateProfileStatus(text);
      await sock.sendMessage(
        jid,
        { text: `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ✅ വാട്‌സാപ്പ് ബയോ (About) *${text}* എന്നാക്കി മാറ്റി!\n╰━━━━━━━━━━━━━━━━━━╯` },
        { quoted: msg }
      );
    },
  },
  {
    pattern: 'whois ?(.*)',
    fromMe: false,
    desc: () => 'Get WhatsApp user profile picture and bio',
    type: 'whatsapp',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const target =
        msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] ||
        msg.message?.extendedTextMessage?.contextInfo?.participant ||
        jid;

      if (!target.endsWith('@s.whatsapp.net')) {
        return await sock.sendMessage(
          jid,
          { text: '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ ഒരാളുടെ മെസ്സേജിന് റിപ്ലൈ ആയി `.whois` അയക്കുക!\n╰━━━━━━━━━━━━━━━━━━╯' },
          { quoted: msg }
        );
      }

      let ppUrl;
      try {
        ppUrl = await sock.profilePictureUrl(target, 'image');
      } catch (_) {}
      let status = 'No bio';
      try {
        const s = await sock.fetchStatus(target);
        status = s?.status || 'No bio';
      } catch (_) {}

      const caption =
        `╭━━━〔 ☭ *RFK BOT • USER INFO* ☭ 〕━━━╮\n` +
        `┃ 📱 *Number:* +${target.split('@')[0]}\n` +
        `┃ 📝 *Bio:* ${status}\n` +
        `╰━━━━━━━━━━━━━━━━━━━━━━━╯`;

      if (ppUrl) {
        await sock.sendMessage(jid, { image: { url: ppUrl }, caption }, { quoted: msg });
      } else {
        await sock.sendMessage(jid, { text: caption }, { quoted: msg });
      }
    },
  },
  {
    pattern: 'jid ?(.*)',
    fromMe: false,
    desc: () => 'Get chat or user JID',
    type: 'whatsapp',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const target = msg.message?.extendedTextMessage?.contextInfo?.participant || jid;
      await sock.sendMessage(
        jid,
        { text: `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ 🆔 *JID:* \`${target}\`\n╰━━━━━━━━━━━━━━━━━━╯` },
        { quoted: msg }
      );
    },
  },
  {
    pattern: 'forward ?(.*)',
    fromMe: true,
    desc: () => 'Forward a replied message to any number or JID',
    type: 'whatsapp',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const text = String(ctx.match || ctx.text || '').trim();
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;

      if (!quoted || !text) {
        return await sock.sendMessage(
          jid,
          { text: '╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ❌ ഫോർവേഡ് ചെയ്യേണ്ട മെസ്സേജിന് റിപ്ലൈ ആയി `.forward 919876543210` എന്ന് അയക്കുക!\n╰━━━━━━━━━━━━━━━━━━╯' },
          { quoted: msg }
        );
      }

      const targetJid = text.includes('@') ? text : `${text.replace(/[^0-9]/g, '')}@s.whatsapp.net`;
      await sock.sendMessage(targetJid, { forward: { key: msg.key, message: quoted } });
      await sock.sendMessage(
        jid,
        { text: `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ✅ *${targetJid} ലേക്ക് ഫോർവേഡ് ചെയ്തു!*\n╰━━━━━━━━━━━━━━━━━━╯` },
        { quoted: msg }
      );
    },
  },
];

for (const cmd of commands) {
  Cosmo(
    {
      pattern: cmd.pattern,
      fromMe: cmd.fromMe,
      desc: cmd.desc,
      type: cmd.type,
    },
    cmd.execute
  );
}

module.exports = commands;
