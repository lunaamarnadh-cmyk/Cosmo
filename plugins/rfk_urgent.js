'use strict';

<<<<<<< HEAD
const __rfkLib = (() => {
  for (const p of ["../lib", "../../lib", "../src/lib", "./lib"]) {
    try { return require(p); } catch (_) {}
  }
  throw new Error("RFK_LIB_NOT_FOUND");
})();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const GLOBAL_SUDO = ['917907228818', '918086165391'];

function cleanDigits(val) {
  return String(val || '').split(':')[0].split('@')[0].replace(/\D/g, '');
}

function isAuthorized(ctx) {
  if (ctx?.isOwner || ctx?.isSudo || ctx?.fromMe || ctx?.msg?.key?.fromMe) {
    return true;
  }
  const num = cleanDigits(
    ctx?.sender || ctx?.msg?.key?.participant || ctx?.jid || ''
  );
  return GLOBAL_SUDO.some((o) => num === o || num.endsWith(o) || o.endsWith(num));
}

=======
const { Cosmo } = require('../lib');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

>>>>>>> upstream/main
function getQuotedContext(msg) {
  const m = msg?.message || {};
  const ext =
    m.extendedTextMessage ||
    m.ephemeralMessage?.message?.extendedTextMessage ||
    m.viewOnceMessage?.message?.extendedTextMessage ||
    m.viewOnceMessageV2?.message?.extendedTextMessage ||
    m.viewOnceMessageV2Extension?.message?.extendedTextMessage;
  const ctxInfo = ext?.contextInfo;
  if (!ctxInfo || !ctxInfo.quotedMessage) return null;

  return {
    key: {
      remoteJid: ctxInfo.remoteJid || msg.key?.remoteJid,
      fromMe: false,
      id: ctxInfo.stanzaId,
      participant: ctxInfo.participant,
    },
    message: ctxInfo.quotedMessage,
  };
}

function extractQuotedText(quotedMsg) {
  if (!quotedMsg) return '';
  const inner =
    quotedMsg.ephemeralMessage?.message ||
    quotedMsg.viewOnceMessage?.message ||
    quotedMsg.viewOnceMessageV2?.message ||
    quotedMsg;

  return (
    inner.conversation ||
    inner.extendedTextMessage?.text ||
    inner.imageMessage?.caption ||
    inner.videoMessage?.caption ||
    inner.documentMessage?.caption ||
    ''
  );
}

function hasQuotedMedia(quotedMsg) {
  if (!quotedMsg) return false;
  const inner =
    quotedMsg.ephemeralMessage?.message ||
    quotedMsg.viewOnceMessage?.message ||
    quotedMsg.viewOnceMessageV2?.message ||
    quotedMsg;

  return Boolean(
    inner.imageMessage ||
      inner.videoMessage ||
      inner.audioMessage ||
      inner.documentMessage ||
      inner.stickerMessage
  );
}

async function getAllGroupJids(sock) {
  const groups = await sock.groupFetchAllParticipating();
  return Object.keys(groups || {}).filter((id) => id && id.endsWith('@g.us'));
}

async function sendToAllGroups(sock, groupJids, payloadBuilder) {
  let sentCount = 0;
  let failedCount = 0;

  for (const gid of groupJids) {
    try {
      const content = await payloadBuilder(gid);
      if (!content) {
        failedCount++;
        continue;
      }
      await sock.sendMessage(gid, content);
      sentCount++;
      await sleep(700);
    } catch (_) {
      failedCount++;
    }
  }

  return { sentCount, failedCount };
}

async function handleUrgentBroadcast(ctx) {
  const { sock, msg, jid } = ctx;
  const sendReply = (text) => sock.sendMessage(jid, { text }, { quoted: msg });

<<<<<<< HEAD
  if (!isAuthorized(ctx)) {
    return await sendReply('❌ *This command is only for the Bot Owner!*');
  }

=======
>>>>>>> upstream/main
  const argText = String(ctx.match || '').trim();
  const quoted = getQuotedContext(msg);
  const quotedText = quoted ? extractQuotedText(quoted.message).trim() : '';
  const quotedMedia = quoted ? hasQuotedMedia(quoted.message) : false;

  const combinedText = [argText, quotedText].filter(Boolean).join('\n\n').trim();

  if (!combinedText && !quotedMedia) {
    return await sendReply(
      '⚠️ *Usage:*\n' +
        '• `.urgent <message>`\n' +
        '• Reply to any text/photo/video/audio/doc with `.urgent` (or `.urgent <extra text>`)'
    );
  }

  let groupJids = [];
  try {
    groupJids = await getAllGroupJids(sock);
  } catch (err) {
    return await sendReply(`❌ ഗ്രൂപ്പുകൾ എടുക്കാൻ കഴിഞ്ഞില്ല: ${err?.message || err}`);
  }

  if (!groupJids.length) {
    return await sendReply('ℹ️ ബോട്ട് നിലവിൽ ഒരു ഗ്രൂപ്പിലും ഇല്ല.');
  }

  await sendReply(`⏳ *RFK URGENT* അയക്കുന്നു... (${groupJids.length} ഗ്രൂപ്പുകൾ)`);

  const header = `🚨 *URGENT BROADCAST • RFK BOT* 🚨\n\n`;

  const { sentCount, failedCount } = await sendToAllGroups(sock, groupJids, async () => {
    if (quotedMedia) {
      return {
        forward: quoted,
      };
    }
    return {
      text: `${header}${combinedText}`,
    };
  });

  await sendReply(
    `✅ *URGENT BROADCAST COMPLETED!*\n` +
      `• Sent: *${sentCount}* groups\n` +
      `• Failed: *${failedCount}* groups`
  );
}

const urgentCmd = {
  pattern: 'urgent ?([\\s\\S]*)',
  alias: ['rfkurgent'],
  fromMe: false,
  desc: () => 'Send an urgent text or quoted message to all groups from PM or group',
  type: 'group',
  execute: handleUrgentBroadcast,
};

Cosmo(
  {
    pattern: urgentCmd.pattern,
    alias: urgentCmd.alias,
    fromMe: urgentCmd.fromMe,
    desc: urgentCmd.desc,
    type: urgentCmd.type,
  },
  urgentCmd.execute
);

module.exports = [urgentCmd];
