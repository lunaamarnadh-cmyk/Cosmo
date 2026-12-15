'use strict';

const { Cosmo } = require('../lib');

const ownerCommand = {
  pattern: 'owner',
  alias: ['creator', 'dev', 'rfk'],
  desc: () => 'Show RFK BOT Owner contact cards and links',
  type: 'main',
  async execute({ sock, msg, jid }) {
    const ownerNumber1 = '917907228818';
    const ownerNumber2 = '918086165391';
    const ownerName = '𝐑𝐅𝐊 𝐂𝐇𝐄𝐊𝐔𝐓𝐇𝐀𝐀𝐍';
    const youtubeLink = 'https://youtube.com/@rfkmod4333';
    const whatsappLink1 = `https://wa.me/${ownerNumber1}`;
    const whatsappLink2 = `https://wa.me/${ownerNumber2}`;

    // 1. Owner Contact Cards (2 vCards)
    const vcard1 =
      'BEGIN:VCARD\n' +
      'VERSION:3.0\n' +
      `FN:${ownerName} (1)\n` +
      'ORG:RFK MODS;\n' +
      `TEL;type=CELL;type=VOICE;waid=${ownerNumber1}:+${ownerNumber1}\n` +
      'END:VCARD';

    const vcard2 =
      'BEGIN:VCARD\n' +
      'VERSION:3.0\n' +
      `FN:${ownerName} (2)\n` +
      'ORG:RFK MODS;\n' +
      `TEL;type=CELL;type=VOICE;waid=${ownerNumber2}:+${ownerNumber2}\n` +
      'END:VCARD';

    await sock.sendMessage(
      jid,
      {
        contacts: {
          displayName: ownerName,
          contacts: [{ vcard: vcard1 }, { vcard: vcard2 }],
        },
      },
      { quoted: msg }
    );

    // 2. YouTube & WhatsApp Links Message
    const caption =
      `╭━━━〔 *乂 𝐑𝐅𝐊 𝐁𝐎𝐓 𝐎𝐖𝐍𝐄𝐑 乂* 〕━━━╮\n` +
      `┃\n` +
      `┃ 👤 *Name:* ${ownerName}\n` +
      `┃ 📱 *Number 1:* +${ownerNumber1}\n` +
      `┃ 📱 *Number 2:* +${ownerNumber2}\n` +
      `┃\n` +
      `┃ 🎬 *YouTube Channel:*\n` +
      `┃ ${youtubeLink}\n` +
      `┃\n` +
      `┃ 💬 *WhatsApp 1:* ${whatsappLink1}\n` +
      `┃ 💬 *WhatsApp 2:* ${whatsappLink2}\n` +
      `┃\n` +
      `╰━━━━━━━━━━━━━━━━━━━━━━━╯`;

    await sock.sendMessage(
      jid,
      {
        text: caption,
        contextInfo: {
          externalAdReply: {
            title: '𝐑𝐅𝐊 𝐌𝐎𝐃𝐒 • 𝐎𝐟𝐟𝐢𝐜𝐢𝐚𝐥',
            body: 'Tap to subscribe on YouTube',
            thumbnailUrl: 'https://files.catbox.moe/c6gg07.jpg',
            sourceUrl: youtubeLink,
            mediaType: 1,
            renderLargerThumbnail: true,
          },
        },
      },
      { quoted: msg }
    );
  },
};

Cosmo(
  {
    pattern: ownerCommand.pattern,
    alias: ownerCommand.alias,
    fromMe: false,
    desc: ownerCommand.desc,
    type: ownerCommand.type,
  },
  ownerCommand.execute
);

module.exports = [ownerCommand];
