'use strict';

const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { Cosmo } = require('../lib');

const STATUS_FILE = path.join(process.cwd(), 'data', 'rfk_autostatus.json');
const DEFAULT_EMOJI = process.env.RFK_STATUS_EMOJI || '❤️';
const processedIds = new Set();

function ensureDir() {
  const dir = path.dirname(STATUS_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function getStatusConfig() {
  ensureDir();
  if (fs.existsSync(STATUS_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8'));
      return {
        enabled: data.enabled !== undefined ? Boolean(data.enabled) : true,
        save: data.save !== undefined ? Boolean(data.save) : true,
        like: data.like !== undefined ? Boolean(data.like) : true,
        emoji: data.emoji || DEFAULT_EMOJI,
      };
    } catch (_) {}
  }
  return { enabled: true, save: true, like: true, emoji: DEFAULT_EMOJI };
}

function saveStatusConfig(data) {
  ensureDir();
  fs.writeFileSync(STATUS_FILE, JSON.stringify(data, null, 2));
}

async function downloadMedia(msgContent, type) {
  const stream = await downloadContentFromMessage(msgContent, type);
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function unwrapMsg(m) {
  let curr = m;
  for (let i = 0; i < 4 && curr; i++) {
    if (curr.ephemeralMessage?.message) curr = curr.ephemeralMessage.message;
    else if (curr.viewOnceMessage?.message) curr = curr.viewOnceMessage.message;
    else if (curr.viewOnceMessageV2?.message) curr = curr.viewOnceMessageV2.message;
    else break;
  }
  return curr;
}

async function handleStatusEvent({ sock, msg }) {
  try {
    if (!msg || !msg.key || msg.key.fromMe) return;
    const msgId = msg.key.id;
    if (msgId && processedIds.has(msgId)) return;
    if (msgId) {
      processedIds.add(msgId);
      if (processedIds.size > 500) {
        const first = processedIds.values().next().value;
        processedIds.delete(first);
      }
    }

    const cfg = getStatusConfig();
    const sender = msg.key.participant || msg.participant;
    const keyWithParticipant = sender
      ? { ...msg.key, remoteJid: 'status@broadcast', participant: sender }
      : msg.key;

    // 1. Auto Status View (ON by default)
    if (cfg.enabled) {
      try {
        await sock.readMessages([keyWithParticipant]);
      } catch (err) {
        console.error('Auto status view error:', err.message);
      }
      if (sender && typeof sock.sendReadReceipt === 'function') {
        try {
          await sock.sendReadReceipt('status@broadcast', sender, [msg.key.id]);
        } catch (_) {}
      }
    }

    // 2. Auto Status Like / React (ON by default)
    if (cfg.like && sender && typeof sock.sendMessage === 'function') {
      try {
        await sock.sendMessage(
          'status@broadcast',
          {
            react: {
              key: keyWithParticipant,
              text: cfg.emoji || '❤️',
            },
          },
          { statusJidList: [sender] }
        );
      } catch (err) {
        console.error('Auto status like error:', err.message);
      }
    }

    // 3. Auto Status Save (ON by default)
    if (cfg.save && msg.message && sender && sender !== 'status@broadcast') {
      const myJid = sock.user?.id
        ? sock.user.id.split(':')[0] + '@s.whatsapp.net'
        : null;
      if (!myJid) return;

      const pushName = msg.pushName || sender.split('@')[0];
      const senderNum = sender.split('@')[0];
      const m = unwrapMsg(msg.message);

      try {
        if (m?.imageMessage) {
          const buffer = await downloadMedia(m.imageMessage, 'image');
          const caption = m.imageMessage.caption || '';
          await sock.sendMessage(myJid, {
            image: buffer,
            caption:
              `╭━━━〔 ☭ *RFK BOT • STATUS* ☭ 〕━━━╮\n` +
              `┃ 📥 *Auto Status Saved*\n` +
              `┃ 👤 *From:* ${pushName} (+${senderNum})\n` +
              (caption ? `┃ 📝 *Caption:* ${caption}\n` : '') +
              `╰━━━━━━━━━━━━━━━━━━━━━━━━╯`,
          });
        } else if (m?.videoMessage) {
          const buffer = await downloadMedia(m.videoMessage, 'video');
          const caption = m.videoMessage.caption || '';
          await sock.sendMessage(myJid, {
            video: buffer,
            caption:
              `╭━━━〔 ☭ *RFK BOT • STATUS* ☭ 〕━━━╮\n` +
              `┃ 📥 *Auto Status Saved*\n` +
              `┃ 👤 *From:* ${pushName} (+${senderNum})\n` +
              (caption ? `┃ 📝 *Caption:* ${caption}\n` : '') +
              `╰━━━━━━━━━━━━━━━━━━━━━━━━╯`,
          });
        } else if (m?.audioMessage) {
          const buffer = await downloadMedia(m.audioMessage, 'audio');
          await sock.sendMessage(myJid, {
            audio: buffer,
            mimetype: 'audio/mp4',
            ptt: m.audioMessage.ptt || false,
          });
          await sock.sendMessage(myJid, {
            text:
              `╭━━━〔 ☭ *RFK BOT • STATUS* ☭ 〕━━━╮\n` +
              `┃ 📥 *Audio Status Saved*\n` +
              `┃ 👤 *From:* ${pushName} (+${senderNum})\n` +
              `╰━━━━━━━━━━━━━━━━━━━━━━━━╯`,
          });
        }
      } catch (err) {
        console.error('Auto status save error:', err.message);
      }
    }
  } catch (err) {
    console.error('Status handler error:', err.message);
  }
}

async function handleRfkStatusCmd(ctx) {
  const { sock, msg, jid } = ctx;
  const reply = async (text) =>
    await sock.sendMessage(jid, { text }, { quoted: msg });

  const cfg = getStatusConfig();
  const arg = String(ctx.match || ctx.text || '').trim().toLowerCase();

  if (arg === 'on') {
    cfg.enabled = true;
    saveStatusConfig(cfg);
    return await reply('✅ *RFK Auto Status View ON ആക്കിയിട്ടുണ്ട്!*');
  }
  if (arg === 'off') {
    cfg.enabled = false;
    saveStatusConfig(cfg);
    return await reply('❌ *RFK Auto Status View OFF ആക്കിയിട്ടുണ്ട്!*');
  }
  if (arg === 'save on') {
    cfg.save = true;
    saveStatusConfig(cfg);
    return await reply('✅ *RFK Auto Status Save ON ആക്കിയിട്ടുണ്ട്!*');
  }
  if (arg === 'save off') {
    cfg.save = false;
    saveStatusConfig(cfg);
    return await reply('❌ *RFK Auto Status Save OFF ആക്കിയിട്ടുണ്ട്!*');
  }
  if (arg === 'like on' || arg === 'react on') {
    cfg.like = true;
    saveStatusConfig(cfg);
    return await reply(`✅ *RFK Auto Status React (${cfg.emoji}) ON ആക്കിയിട്ടുണ്ട്!*`);
  }
  if (arg === 'like off' || arg === 'react off') {
    cfg.like = false;
    saveStatusConfig(cfg);
    return await reply('❌ *RFK Auto Status React OFF ആക്കിയിട്ടുണ്ട്!*');
  }

  return await reply(
    `╭━━━〔 ☭ *RFK BOT • STATUS* ☭ 〕━━━╮\n` +
      `┃ 👁️ *Status View:* ${cfg.enabled ? 'ON ✅' : 'OFF ❌'}\n` +
      `┃ ❤️ *Status React:* ${cfg.like ? `ON (${cfg.emoji}) ✅` : 'OFF ❌'}\n` +
      `┃ 📥 *Status Save:* ${cfg.save ? 'ON ✅' : 'OFF ❌'}\n` +
      `┃\n` +
      `┃ *കമാൻഡുകൾ:*\n` +
      `┃ • *.rfkstatus on / off*\n` +
      `┃ • *.rfkstatus react on / off*\n` +
      `┃ • *.rfkstatus save on / off*\n` +
      `╰━━━━━━━━━━━━━━━━━━━━━━━━╯`
  );
}

Cosmo({ on: 'status' }, handleStatusEvent);

Cosmo(
  {
    pattern: 'rfkstatus ?(.*)',
    alias: ['rfkasv'],
    fromMe: true,
    desc: () => 'RFK auto view, react and save WhatsApp statuses',
    type: 'owner',
  },
  handleRfkStatusCmd
);

module.exports = [
  { on: 'status', execute: handleStatusEvent },
  { pattern: 'rfkstatus ?(.*)', execute: handleRfkStatusCmd },
];
