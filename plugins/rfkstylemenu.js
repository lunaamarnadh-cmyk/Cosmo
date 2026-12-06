const config = require('../config');

function buildStyleMenu(senderName) {
  const ownerName = config.BOT_OWNER || 'RFK BOT MODS';
  const botName = config.BOT_NAME || 'RFK COSMO';
  return [
    `╭───『 *⚡ ${botName} MENU* 』───╮`,
    `│ *User  :* ${senderName}`,
    `│ *Owner :* ${ownerName}`,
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
}

async function handleTextMenu(message) {
  try {
    const jid = message?.jid || message?.chat || message?.key?.remoteJid || '';
    if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter')) return false;

    const rawBody = String(
      message?.body ||
      message?.text ||
      message?.msg?.conversation ||
      message?.msg?.extendedTextMessage?.text ||
      ''
    ).trim();

    // Remove variation selectors / spaces around ⚡ and check "menu" or "⚡menu"
    const normalized = rawBody.replace(/\uFE0F/g, '').replace(/^⚡\s*/, '').trim();
    if (!/^menu$/i.test(normalized)) return false;

    const senderName = message?.pushName || message?.senderName || 'RFK';
    const menuText = buildStyleMenu(senderName);

    if (typeof message?.reply === 'function') {
      await message.reply(menuText);
      return true;
    }

    const sock = message?.sock || message?.client;
    if (sock && typeof sock.sendMessage === 'function') {
      await sock.sendMessage(jid, { text: menuText }, { quoted: message?.msg || message });
      return true;
    }

    return false;
  } catch (err) {
    console.error('[rfkstylemenu error]:', err);
    return false;
  }
}

Cosmo(
  {
    on: 'text',
    fromMe: false,
    dontAddCommandList: true
  },
  handleTextMenu
);

Cosmo(
  {
    on: 'text',
    fromMe: true,
    dontAddCommandList: true
  },
  handleTextMenu
);
