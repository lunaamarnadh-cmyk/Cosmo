'use strict';

const { Cosmo } = require('../lib');

const OWNER_NAME = process.env.RFK_OWNER_NAME || '☭ RFK സൈബർ ചെകുത്താൻ ☭';
const OWNER_NUMBERS = [
  '918086165391',
  '917907228818',
];
const OWNER_IMAGE =
  process.env.RFK_OWNER_IMAGE || 'https://lokixer.onrender.com/file/tlikyemiesvuh.jpg';

async function fetchImageBuffer(url) {
  if (!url) return null;
  try {
    if (typeof fetch === 'function') {
      const res = await fetch(url);
      if (res.ok) {
        const arr = await res.arrayBuffer();
        return Buffer.from(arr);
      }
    }
  } catch (_) {}
  return null;
}

async function sendRfkOwner(ctx) {
  const { sock, msg, jid } = ctx;
  let photoB64 = '';

  const imgBuf = await fetchImageBuffer(OWNER_IMAGE);
  if (imgBuf && imgBuf.length > 0) {
    photoB64 = imgBuf.toString('base64');
  }

  const vcardLines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${OWNER_NAME}`,
    `ORG:RFK BOT;`,
    ...OWNER_NUMBERS.map((num, idx) => {
      const clean = String(num).replace(/\D/g, '');
      const label = idx === 0 ? 'CELL' : 'WORK';
      return `TEL;type=${label};type=VOICE;waid=${clean}:+${clean}`;
    }),
  ];
  if (photoB64) {
    vcardLines.push(`PHOTO;ENCODING=b;TYPE=JPEG:${photoB64}`);
  }
  vcardLines.push('END:VCARD');

  await sock.sendMessage(
    jid,
    {
      contacts: {
        displayName: OWNER_NAME,
        contacts: [{ vcard: vcardLines.join('\n') }],
      },
    },
    { quoted: msg }
  );
}

const ownerCmd = {
  pattern: 'rfkowner',
  alias: ['owner'],
  fromMe: false,
  desc: () => 'Send RFK BOT owner contact card',
  type: 'misc',
  execute: sendRfkOwner,
};

Cosmo(
  {
    pattern: ownerCmd.pattern,
    alias: ownerCmd.alias,
    fromMe: ownerCmd.fromMe,
    desc: ownerCmd.desc,
    type: ownerCmd.type,
  },
  ownerCmd.execute
);

module.exports = [ownerCmd];
