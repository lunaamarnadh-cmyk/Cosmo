const config = require('../config');

async function sendVideoMenu(sock, m, extra = {}) {
  const chatId = m?.chat || m?.key?.remoteJid;
  if (!chatId || !sock || typeof sock.sendMessage !== 'function') return;

  const botName = config.BOT_NAME || 'RFK BOT';
  const ownerName = config.BOT_OWNER || 'RFK CHEKUTHAAN';
  const rawPrefix = typeof config.PREFIX === 'string' ? config.PREFIX : '';
  const isNonePrefix = !rawPrefix || rawPrefix.trim().toLowerCase() === 'none';
  const displayPrefix = isNonePrefix ? 'NONE' : rawPrefix.trim();
  const cmdPrefix = isNonePrefix ? '' : rawPrefix.trim();
  const mode = typeof config.MODE === 'string' ? config.MODE.toUpperCase() : 'PRIVATE';
  const videoUrl = config.MENU_VIDEO || 'https://lokixer.onrender.com/file/hrywmlezviqge.mp4';

  const caption = [
    `╭───❖ *${botName}* ❖───╮`,
    `│ 👑 *Owner*  : ${ownerName}`,
    `│ ⚡ *Mode*   : ${mode}`,
    `│ 🔤 *Prefix* : ${displayPrefix}`,
    `╰─────────────────────╯`,
    ``,
    `✦ *RFK BOT COMMANDS* ✦`,
    `  ▸ ${cmdPrefix}menu`,
    `  ▸ ${cmdPrefix}rmenu`,
    `  ▸ ${cmdPrefix}ping`,
    `  ▸ ${cmdPrefix}alive`,
    `  ▸ ${cmdPrefix}owner`,
    `  ▸ ${cmdPrefix}autostatus on`,
    `  ▸ ${cmdPrefix}autostatus off`,
    ``,
    `> *Powered by RFK BOT*`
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
  desc: 'Send RFK BOT menu with video',
  category: 'core',
  execute: sendVideoMenu,
  run: sendVideoMenu,
  on: sendVideoMenu
};
