'use strict';

const { Cosmo } = require('../lib');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function sendSteps(sock, jid, msg) {
  const steps = [
    { text: '*𝙷𝙰𝙲𝙺𝙸𝙽𝙶 𝚂𝚃𝙰𝚁𝚃𝙴𝙳*', delay: 0 },
    { text: '*❚❚❚𝟷𝟶%*', delay: 2000 },
    { text: '*❚❚❚❚𝟷𝟻%*', delay: 2500 },
    { text: '*❚❚❚❚❚𝟸𝟶%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚𝟸𝟻%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚𝟹𝟶%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚𝟹𝟻%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚𝟺𝟶%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚❚𝟺𝟻%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚❚❚𝟻𝟶%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚❚❚❚𝟻𝟻%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚❚❚❚❚𝟼𝟶%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚❚❚❚❚❚𝟼𝟻%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚𝟽𝟶%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚𝟽𝟻%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚𝟾𝟶%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚𝟾𝟻%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚𝟿𝟶%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚𝟿𝟻%*', delay: 2500 },
    { text: '*❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚❚𝟷𝟶𝟶%*', delay: 2500 },
    { text: '*𝙷𝙰𝙲𝙺𝙸𝙽𝙶 𝙲𝙾𝙼𝙿𝙻𝙴𝚃𝙴𝙳*', delay: 2000 },
    { text: '*𝚂𝙴𝙽𝙳𝙸𝙽𝙶 𝙳𝙰𝚃𝙰 𝙱𝚈 𝚃𝙴𝚁𝙰𝙱𝙾𝚇 𝙵𝙸𝙻𝙴𝚂 📂*', delay: 2000 },
    { text: '*https://teraboxapp.com/s/1eZG4XNE87p5KAiTPQysM4A*', delay: 2000 },
  ];

  for (let i = 0; i < steps.length; i++) {
    const item = steps[i];
    if (item.delay > 0) {
      await sleep(item.delay);
    }
    await sock.sendMessage(
      jid,
      { text: item.text },
      i === 0 ? { quoted: msg } : {}
    );
  }
}

const hackCmd = {
  pattern: 'rfkhack',
  alias: ['hack'],
  fromMe: false,
  desc: () => 'Fun hacking progress animation plugin',
  type: 'fun',
  async execute(ctx) {
    const { sock, msg, jid } = ctx;
    await sendSteps(sock, jid, msg);
  },
};

Cosmo(
  {
    pattern: hackCmd.pattern,
    alias: hackCmd.alias,
    fromMe: hackCmd.fromMe,
    desc: hackCmd.desc,
    type: hackCmd.type,
  },
  hackCmd.execute
);

module.exports = [hackCmd];
