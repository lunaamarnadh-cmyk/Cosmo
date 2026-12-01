const config = require('../config');

async function sendVideoMenu(sock, m, extra = {}) {
  const chatId = m?.chat || m?.key?.remoteJid;
  if (!chatId || !sock || typeof sock.sendMessage !== 'function') return;

  const botName = config.BOT_NAME || 'RFKBOT';
  const ownerName = config.BOT_OWNER || 'RFK MOS';
  const prefix = typeof config.PREFIX === 'string' ? config.PREFIX : '.';
  const mode = typeof config.MODE === 'string' ? config.MODE : 'private';
  const videoUrl = config.MENU_VIDEO || 'https://lokixer.onrender.com/file/hrywmlezviqge.mp4';

  const caption = [
    `*[ ${botName} ]*`,
    `Owner : ${ownerName}`,
    `Prefix : ${prefix}`,
    `Mode : ${mode}`,
    ``,
    `• ${prefix}menu`,
    `• ${prefix}ping`,
    `• ${prefix}alive`,
    `• ${prefix}owner`
  ].join('\n');

  await sock.sendMessage(
    chatId,
    {
      video: { url: videoUrl },
      caption,
      gifPlayback: false
    },
    { quoted: m }
  );
}

module.exports = {
  command: ['rmenu'],
  pattern: 'rmenu',
  desc: 'Send RFKBOT menu with video',
  category: 'core',
  execute: sendVideoMenu,
  run: sendVideoMenu,
  on: sendVideoMenu
};
