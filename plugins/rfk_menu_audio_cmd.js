const DEFAULT_MENU_AUDIO = 'https://files.catbox.moe/27iybt.mpeg';

module.exports = {
  command: 'setmenuaudio',
  aliases: ['menuvoice', 'botsetaudio'],
  category: 'settings',
  execute: async (sock, msg, args, { from }) => {
    const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const isQuotedAudio = Boolean(quoted?.audioMessage);
    const inputUrl = (args[0] || '').trim();

    if (inputUrl && /^https?:\/\//i.test(inputUrl)) {
      global.rfkMenuAudio = inputUrl;
      return sock.sendMessage(
        from,
        { text: `✅ Menu audio URL updated:\n${inputUrl}` },
        { quoted: msg }
      );
    }

    if (isQuotedAudio) {
      global.rfkMenuAudio = DEFAULT_MENU_AUDIO;
      return sock.sendMessage(
        from,
        {
          text: `✅ Audio reply detected. Fallback URL active:\n${global.rfkMenuAudio}`
        },
        { quoted: msg }
      );
    }

    return sock.sendMessage(
      from,
      {
        text: `Usage:\n.setmenuaudio https://files.catbox.moe/27iybt.mpeg\n(or reply to an audio message)`
      },
      { quoted: msg }
    );
  }
};
