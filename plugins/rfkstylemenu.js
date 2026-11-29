const config = require('../config');

async function sendStyleMenu(m, sock, chatId) {
  const targetChat = chatId || m?.key?.remoteJid || m?.jid || m?.chat;
  const client = sock || m?.sock || m?.client;
  if (!client || typeof client.sendMessage !== 'function' || !targetChat) return;

  const ownerName = config.BOT_OWNER || 'RFK BOT MODS';
  const botName = config.BOT_NAME || 'RFK COSMO';
  const menuText = [
    `╭───『 *⚡ ${botName} MENU* 』───╮`,
    `│ *Owner :* ${ownerName}`,
    `│ *Style :* Custom Menu`,
    `╰─────────────────────────╯`,
    ``,
    `💬 *Comment*`,
    `• comment <text>`,
    ``,
    `📢 *Tag All*`,
    `• tagall <message>`,
    ``,
    `📍 *Location*`,
    `• Share Location / Live Location`,
    ``,
    `— *${ownerName}*`
  ].join('\n');

  await client.sendMessage(targetChat, { text: menuText }, { quoted: m });
}

module.exports = {
  command: ['menu'],
  pattern: 'menu',
  desc: 'Send custom RFK style menu',
  category: 'core',
  execute: sendStyleMenu,
  run: sendStyleMenu,
  on: sendStyleMenu
};
