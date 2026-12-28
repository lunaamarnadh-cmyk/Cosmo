'use strict';

const { Cosmo } = require('../lib');

const DEFAULT_OWNERS = [
  '918086165391',
  '917907228818',
  '918848047689',
];

function getOwnerSet() {
  const envRaw = String(process.env.SUDO || process.env.OWNER_NUMBERS || '');
  const envNums = envRaw
    .split(',')
    .map((s) => s.replace(/\D/g, ''))
    .filter(Boolean);
  return new Set([...DEFAULT_OWNERS, ...envNums]);
}

function extractNumber(ctx) {
  const candidates = [
    ctx?.sender,
    ctx?.msg?.key?.participant,
    ctx?.msg?.participant,
    ctx?.msg?.key?.remoteJid,
    ctx?.jid,
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    const str = String(raw);
    if (str.endsWith('@lid')) continue;
    const num = str.split(':')[0].split('@')[0].replace(/\D/g, '');
    if (num.length >= 10) return num;
  }
  return '';
}

function isAuthorizedOwner(ctx) {
  if (ctx?.msg?.key?.fromMe) return true;
  const num = extractNumber(ctx);
  return Boolean(num && getOwnerSet().has(num));
}

Cosmo(
  {
    pattern: 'rfkowner',
    alias: ['ownercheck'],
    fromMe: false,
    desc: 'Pre-configured owner/SUDO check for RFK BOT',
    type: 'owner',
  },
  async (ctx) => {
    if (!isAuthorizedOwner(ctx)) return;
    const num = extractNumber(ctx) || 'linked-account';
    await ctx.sock.sendMessage(
      ctx.jid,
      {
        text: [
          '🛡️ *RFK BOT Owner Verified*',
          `• Number: ${num}`,
          '• Status: Pre-added owner list active',
        ].join('\n'),
      },
      { quoted: ctx.msg }
    );
  }
);
