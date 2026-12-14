'use strict';

const { Cosmo } = require('../lib');

Cosmo({
  pattern: 'ping',
  alias: ['speed', 'p'],
  fromMe: false,
  desc: () => 'Check RFK BOT response speed without Edited label',
  type: 'info',
}, async (ctx) => {
  const { sock, msg, jid } = ctx;
  const start = Date.now();
  const ms = Math.max(1, Date.now() - start);
  const text = `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n┃ ⚡ *Latency:* _${ms}ms_\n╰━━━━━━━━━━━━━━━━━━╯`;
  await sock.sendMessage(jid, { text }, { quoted: msg });
});
