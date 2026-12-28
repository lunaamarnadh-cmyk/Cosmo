async function sendText(message, text) {
  if (typeof message.reply === 'function') {
    return await message.reply(text);
  }
  const jid = message.jid || message.chat || message.key?.remoteJid;
  if (message.sock && typeof message.sock.sendMessage === 'function' && jid) {
    return await message.sock.sendMessage(jid, { text }, { quoted: message.msg || message });
  }
}

async function handleComment(message, rawText) {
  try {
    const text = (rawText || '').trim();
    if (!text) {
      await sendText(
        message,
        'കമന്റ് നൽകാൻ *comment നിങ്ങളുടെ കമന്റ്* എന്ന് അയക്കുക.\n\n*ഉദാഹരണം:*\n• *comment സൂപ്പർ ആയിട്ടുണ്ട്!*'
      );
      return;
    }

    const senderName = message.pushName || message.senderName || 'User';
    const formatted =
      `╭───『 *💬 COMMENT* 』───╮\n` +
      `│ *By:* ${senderName}\n` +
      `╰────────────────────╯\n\n` +
      `📝 ${text}\n\n` +
      `— *RFK BOT MODS*`;

    await sendText(message, formatted);
  } catch (err) {
    await sendText(message, `❌ Comment Error: ${err.message || err}`);
  }
}

// Prefix-free text trigger: matches "comment" or "comment <text>" without leading dot
Cosmo(
  {
    on: 'text',
    fromMe: false,
    dontAddCommandList: true
  },
  async (message) => {
    try {
      if (message.isBot) return false;
      const body = (
        message.body ||
        message.msg?.message?.conversation ||
        message.msg?.message?.extendedTextMessage?.text ||
        ''
      ).trim();

      const match = body.match(/^comment(?:\s+([\s\S]+))?$/i);
      if (!match) return false;

      await handleComment(message, match[1] || '');
      return true;
    } catch (_) {
      return false;
    }
  }
);
