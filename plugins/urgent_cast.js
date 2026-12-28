'use strict';

const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { Cosmo } = require('../lib');

const DATA_DIR = path.join(process.cwd(), 'data');
const CAST_FILE = path.join(DATA_DIR, 'rfk_urgent_groups.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadSavedGroups() {
  ensureDir();
  try {
    if (fs.existsSync(CAST_FILE)) {
      const data = JSON.parse(fs.readFileSync(CAST_FILE, 'utf8'));
      if (Array.isArray(data.groups)) return data.groups;
    }
  } catch (_) {}
  return [];
}

function saveGroups(groups) {
  ensureDir();
  const unique = [...new Set(groups.filter(Boolean))];
  fs.writeFileSync(CAST_FILE, JSON.stringify({ groups: unique }, null, 2));
}

function unwrapMessage(m) {
  let curr = m;
  for (let i = 0; i < 4 && curr; i++) {
    if (curr.ephemeralMessage?.message) curr = curr.ephemeralMessage.message;
    else if (curr.viewOnceMessage?.message) curr = curr.viewOnceMessage.message;
    else if (curr.viewOnceMessageV2?.message) curr = curr.viewOnceMessageV2.message;
    else break;
  }
  return curr;
}

function extractPayload(msg, customCaption = '') {
  const mainMsg = unwrapMessage(msg.message);
  const quoted = unwrapMessage(mainMsg?.extendedTextMessage?.contextInfo?.quotedMessage);
  const target = quoted || mainMsg;

  if (!target) {
    return customCaption ? { text: customCaption } : null;
  }

  if (target.audioMessage) {
    return {
      kind: 'audio',
      content: target.audioMessage,
      mimetype: target.audioMessage.mimetype || 'audio/mp4',
      ptt: Boolean(target.audioMessage.ptt),
      caption: customCaption,
    };
  }

  if (target.imageMessage) {
    return {
      kind: 'image',
      content: target.imageMessage,
      mimetype: target.imageMessage.mimetype || 'image/jpeg',
      caption: customCaption || target.imageMessage.caption || '',
    };
  }

  if (target.videoMessage) {
    return {
      kind: 'video',
      content: target.videoMessage,
      mimetype: target.videoMessage.mimetype || 'video/mp4',
      caption: customCaption || target.videoMessage.caption || '',
    };
  }

  const textVal =
    customCaption ||
    target.conversation ||
    target.extendedTextMessage?.text ||
    target.imageMessage?.caption ||
    target.videoMessage?.caption ||
    '';

  if (textVal && String(textVal).trim()) {
    return {
      kind: 'text',
      text: String(textVal).trim(),
    };
  }

  return null;
}

async function downloadMediaBuffer(mediaContent, mediaType) {
  const stream = await downloadContentFromMessage(mediaContent, mediaType);
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function getTargetGroupJids(sock, mode) {
  if (mode === 'saved') {
    return loadSavedGroups();
  }
  const allGroups = await sock.groupFetchAllParticipating();
  return Object.keys(allGroups || {}).filter((id) => id.endsWith('@g.us'));
}

async function broadcastToGroups(ctx, mode, isUrgentBanner = false) {
  const { sock, msg, jid } = ctx;
  const rawArg = String(ctx.match || '').trim();

  const headerText = isUrgentBanner
    ? `╭━━━〔 🚨 *RFK BOT • URGENT* 🚨 〕━━━╮\n`
    : `╭━━━〔 📢 *RFK BOT • BROADCAST* 📢 〕━━━╮\n`;
  const footerText = `\n╰━━━━━━━━━━━━━━━━━━━━━━━━╯`;

  const formattedText = rawArg
    ? `${headerText}┃ ${rawArg.replace(/\n/g, '\n┃ ')}${footerText}`
    : '';

  const payload = extractPayload(msg, formattedText);

  if (!payload) {
    return await sock.sendMessage(
      jid,
      {
        text:
          `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n` +
          `┃ ❌ അയക്കാൻ മെസ്സേജോ ഓഡിയോയോ ഇല്ല!\n` +
          `┃ • ഒരു മെസ്സേജിനോ ഓഡിയോയ്‌ക്കോ Reply ചെയ്ത്\n` +
          `┃   കമാൻഡ് നൽകുക, അല്ലെങ്കിൽ ടെക്സ്റ്റ് എഴുതുക.\n` +
          `╰━━━━━━━━━━━━━━━━━━╯`,
      },
      { quoted: msg }
    );
  }

  let groupJids = [];
  try {
    groupJids = await getTargetGroupJids(sock, mode);
  } catch (err) {
    return await sock.sendMessage(
      jid,
      { text: `❌ ഗ്രൂപ്പുകൾ എടുക്കാനായില്ല: ${err.message}` },
      { quoted: msg }
    );
  }

  if (!groupJids.length) {
    return await sock.sendMessage(
      jid,
      {
        text:
          mode === 'saved'
            ? '⚠️ സേവ് ചെയ്ത ഗ്രൂപ്പുകളൊന്നുമില്ല! ഗ്രൂപ്പിൽ പോയി *.addcast* അടിക്കുക.'
            : '⚠️ ബോട്ട് അംഗമായ ഗ്രൂപ്പുകളൊന്നും കണ്ടെത്തിയില്ല.',
      },
      { quoted: msg }
    );
  }

  let mediaBuffer = null;
  if (payload.kind === 'audio' || payload.kind === 'image' || payload.kind === 'video') {
    try {
      mediaBuffer = await downloadMediaBuffer(payload.content, payload.kind);
    } catch (err) {
      return await sock.sendMessage(
        jid,
        { text: `❌ മീഡിയ ഡൗൺലോഡ് ചെയ്യാനായില്ല: ${err.message}` },
        { quoted: msg }
      );
    }
  }

  let sentCount = 0;
  let failedCount = 0;

  for (const gJid of groupJids) {
    try {
      if (payload.kind === 'audio') {
        if (payload.caption) {
          await sock.sendMessage(gJid, { text: payload.caption });
          await sleep(300);
        }
        await sock.sendMessage(gJid, {
          audio: mediaBuffer,
          mimetype: payload.mimetype,
          ptt: payload.ptt,
        });
      } else if (payload.kind === 'image') {
        await sock.sendMessage(gJid, {
          image: mediaBuffer,
          mimetype: payload.mimetype,
          caption: payload.caption || undefined,
        });
      } else if (payload.kind === 'video') {
        await sock.sendMessage(gJid, {
          video: mediaBuffer,
          mimetype: payload.mimetype,
          caption: payload.caption || undefined,
        });
      } else {
        const finalTxt = isUrgentBanner
          ? `${headerText}┃ ${payload.text.replace(/\n/g, '\n┃ ')}${footerText}`
          : payload.text;
        await sock.sendMessage(gJid, { text: finalTxt });
      }
      sentCount++;
      await sleep(700);
    } catch (_) {
      failedCount++;
    }
  }

  await sock.sendMessage(
    jid,
    {
      text:
        `╭━━━〔 ☭ *RFK BOT • SENT* ☭ 〕━━━╮\n` +
        `┃ ✅ *Sent:* ${sentCount} groups\n` +
        `┃ ❌ *Failed:* ${failedCount} groups\n` +
        `╰━━━━━━━━━━━━━━━━━━━━━━━━╯`,
    },
    { quoted: msg }
  );
}

const cmds = [
  {
    pattern: 'allgroup ?(.*)',
    alias: ['gcast'],
    fromMe: true,
    desc: () => 'Send message or audio to all groups',
    type: 'tools',
    async execute(ctx) {
      return await broadcastToGroups(ctx, 'all', false);
    },
  },
  {
    pattern: 'urgent ?(.*)',
    alias: ['alert'],
    fromMe: true,
    desc: () => 'Send urgent message or audio to all groups',
    type: 'tools',
    async execute(ctx) {
      return await broadcastToGroups(ctx, 'all', true);
    },
  },
  {
    pattern: 'cast ?(.*)',
    alias: ['scast'],
    fromMe: true,
    desc: () => 'Send message or audio only to saved urgent groups',
    type: 'tools',
    async execute(ctx) {
      return await broadcastToGroups(ctx, 'saved', false);
    },
  },
  {
    pattern: 'addcast',
    fromMe: true,
    desc: () => 'Add current group to saved urgent cast list',
    type: 'tools',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      if (!jid.endsWith('@g.us')) {
        return await sock.sendMessage(jid, { text: '❌ ഇത് ഒരു ഗ്രൂപ്പിൽ മാത്രം ഉപയോഗിക്കുക!' }, { quoted: msg });
      }
      const list = loadSavedGroups();
      if (!list.includes(jid)) {
        list.push(jid);
        saveGroups(list);
      }
      await sock.sendMessage(
        jid,
        {
          text:
            `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n` +
            `┃ ✅ ഈ ഗ്രൂപ്പ് *Urgent Cast* ലിസ്റ്റിൽ ചേർത്തു!\n` +
            `┃ 📊 Total Saved Groups: ${list.length}\n` +
            `╰━━━━━━━━━━━━━━━━━━╯`,
        },
        { quoted: msg }
      );
    },
  },
  {
    pattern: 'remcast',
    fromMe: true,
    desc: () => 'Remove current group from saved urgent cast list',
    type: 'tools',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const list = loadSavedGroups().filter((id) => id !== jid);
      saveGroups(list);
      await sock.sendMessage(
        jid,
        {
          text:
            `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n` +
            `┃ 🗑️ ഈ ഗ്രൂപ്പ് *Urgent Cast* ലിസ്റ്റിൽ നിന്ന് നീക്കി!\n` +
            `┃ 📊 Total Saved Groups: ${list.length}\n` +
            `╰━━━━━━━━━━━━━━━━━━╯`,
        },
        { quoted: msg }
      );
    },
  },
  {
    pattern: 'castlist',
    fromMe: true,
    desc: () => 'Show count of saved urgent cast groups',
    type: 'tools',
    async execute(ctx) {
      const { sock, msg, jid } = ctx;
      const list = loadSavedGroups();
      await sock.sendMessage(
        jid,
        {
          text:
            `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n` +
            `┃ 📋 *Saved Urgent Groups:* ${list.length}\n` +
            `╰━━━━━━━━━━━━━━━━━━╯`,
        },
        { quoted: msg }
      );
    },
  },
];

for (const c of cmds) {
  Cosmo(
    {
      pattern: c.pattern,
      alias: c.alias,
      fromMe: c.fromMe,
      desc: c.desc,
      type: c.type,
    },
    c.execute
  );
}

module.exports = cmds;
