'use strict';

const { Cosmo } = require('../lib');

const TRIGGERS = [
  'sent',
  'send',
  'giv',
  'gib',
  'upload',
  'znt',
  'snt',
  'snd',
  'ayak',
  'അയക്ക്',
  'അയക്കൂ',
];

function extractQuotedMsg(msg) {
  const m = msg?.message || {};
  const ext =
    m.extendedTextMessage ||
    m.ephemeralMessage?.message?.extendedTextMessage ||
    m.viewOnceMessage?.message?.extendedTextMessage ||
    m.viewOnceMessageV2?.message?.extendedTextMessage;
  const ctxInfo = ext?.contextInfo;
  if (!ctxInfo || !ctxInfo.quotedMessage) return null;

  return {
    key: {
      remoteJid: ctxInfo.remoteJid || 'status@broadcast',
      fromMe: false,
      id: ctxInfo.stanzaId,
      participant: ctxInfo.participant,
    },
    message: ctxInfo.quotedMessage,
  };
}

function extractBodyText(msg) {
  const m = msg?.message || {};
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.ephemeralMessage?.message?.conversation ||
    m.ephemeralMessage?.message?.extendedTextMessage?.text ||
    ''
  );
}

async function handleStatusSender(ctx) {
  try {
    const { sock, msg, jid } = ctx;
    if (!sock || !msg || !jid) return;
    if (jid.endsWith('@g.us')) return; // onlyPm equivalent

    const quoted = extractQuotedMsg(msg);
    if (!quoted) return;

    const fromJid = quoted.key.remoteJid || '';
    if (fromJid !== 'status@broadcast' && !quoted.key.participant) return;

    const body = String(ctx.body || extractBodyText(msg) || '').toLowerCase();
    const matched = TRIGGERS.some((word) => body.includes(word));
    if (!matched) return;

    await sock.sendMessage(
      jid,
      { forward: quoted },
      { quoted: msg }
    );
  } catch (err) {
    console.error('[RFK_STATUS_SENDER] Error:', err?.message || err);
  }
}

Cosmo(
  {
    on: 'text',
    fromMe: false,
    dontAddCommandList: true,
    desc: () => 'Automatic status sender on reply keywords',
  },
  handleStatusSender
);

module.exports = [{ on: 'text', execute: handleStatusSender }];
