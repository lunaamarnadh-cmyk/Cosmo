'use strict';

const { Cosmo } = require('../lib');

const restartCmd = {
  pattern: 'restart',
  alias: ['reboot'],
  fromMe: true,
  desc: () => 'Restart RFK BOT cleanly',
  type: 'owner',
  async execute(ctx) {
    const { sock, msg, jid } = ctx;
    await sock.sendMessage(
      jid,
      {
        text:
          `╭━━━〔 ☭ *RFK BOT* ☭ 〕━━━╮\n` +
          `┃ 🔄 *Restarting Bot...*\n` +
          `┃ ⏳ കുറച്ചു നിമിഷങ്ങൾക്കുള്ളിൽ ഓൺ ആകും.\n` +
          `╰━━━━━━━━━━━━━━━━━━╯`,
      },
      { quoted: msg }
    );
    setTimeout(() => {
      process.exit(0);
    }, 800);
  },
};

Cosmo(
  {
    pattern: restartCmd.pattern,
    alias: restartCmd.alias,
    fromMe: restartCmd.fromMe,
    desc: restartCmd.desc,
    type: restartCmd.type,
  },
  restartCmd.execute
);

module.exports = [restartCmd];
