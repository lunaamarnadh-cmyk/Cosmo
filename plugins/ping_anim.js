'use strict';

const { Cosmo } = require('../lib');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pingCommand = {
  pattern: 'ping ?(.*)',
  alias: ['speed', 'p'],
  fromMe: false,
  desc: () => 'Animated RFK BOT Latency & Speed Test',
  type: 'main',
  async execute(ctx) {
    const { sock, msg, jid } = ctx;
    const start = Date.now();

    // 1. Send initial Pong... message
    await sock.sendMessage(jid, { text: '_Pong..._' }, { quoted: msg });

    const latency = Math.max(1, Date.now() - start);

    // 2. Animated progress bar frames
    const frames = [
      `☭ *RFK BOT* ☭\n⚡ _Checking speed..._ [▰▱▱▱▱] 20%`,
      `☭ *RFK BOT* ☭\n⚡ _Checking speed..._ [▰▰▱▱▱] 45%`,
      `☭ *RFK BOT* ☭\n⚡ _Checking speed..._ [▰▰▰▰▱] 80%`,
      `☭ *RFK BOT* ☭\n⚡ *Latency:* _${latency}ms_`,
    ];

    const animMsg = await sock.sendMessage(jid, { text: frames[0] });

    if (animMsg && animMsg.key) {
      for (let i = 1; i < frames.length; i++) {
        await sleep(280);
        try {
          await sock.sendMessage(jid, {
            text: frames[i],
            edit: animMsg.key,
          });
        } catch (_) {
          break;
        }
      }
    }
  },
};

Cosmo(
  {
    pattern: pingCommand.pattern,
    alias: pingCommand.alias,
    fromMe: pingCommand.fromMe,
    desc: pingCommand.desc,
    type: pingCommand.type,
  },
  pingCommand.execute
);

module.exports = [pingCommand];
