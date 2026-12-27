const { getSection, saveSection } = require('../lib/dbSync');

const DEFAULT_MENU_AUDIO = 'https://files.catbox.moe/27iybt.mpeg';
const DEFAULT_PING_AUDIO = 'https://files.catbox.moe/cbgnyi.mpeg';

module.exports = {
  command: ['setmenuvoice', 'setpingvoice', 'resetvoice', 'getvoice'],
  category: 'settings',
  description: 'Update menu and ping PTT voice URLs from WhatsApp',
  async execute(sock, msg, args) {
    const from = msg.key.remoteJid;
    const settings = getSection('settings', {}) || {};
    const cmd = (args?._cmd || '').toLowerCase();
    const url = (args?.[0] || '').trim();

    if (cmd === 'getvoice') {
      return sock.sendMessage(
        from,
        {
          text:
            `🎙️ *RFK BOT ☭ Voice Settings*\n\n` +
            `• Menu Audio: ${settings.menuAudio || DEFAULT_MENU_AUDIO}\n` +
            `• Ping Audio: ${settings.pingAudio || DEFAULT_PING_AUDIO}`
        },
        { quoted: msg }
      );
    }

    if (cmd === 'resetvoice') {
      settings.menuAudio = DEFAULT_MENU_AUDIO;
      settings.pingAudio = DEFAULT_PING_AUDIO;
      saveSection('settings', settings);
      return sock.sendMessage(from, { text: '✅ Menu & Ping voice URLs reset to default.' }, { quoted: msg });
    }

    if (!/^https?:\/\/\S+/i.test(url)) {
      return sock.sendMessage(
        from,
        { text: '⚠️ Valid audio URL നൽകുക.\nഉദാ: `.setmenuvoice https://files.catbox.moe/27iybt.mpeg`' },
        { quoted: msg }
      );
    }

    if (cmd === 'setmenuvoice') {
      settings.menuAudio = url;
      saveSection('settings', settings);
      return sock.sendMessage(from, { text: `✅ Menu voice updated:\n${url}` }, { quoted: msg });
    }

    if (cmd === 'setpingvoice') {
      settings.pingAudio = url;
      saveSection('settings', settings);
      return sock.sendMessage(from, { text: `✅ Ping voice updated:\n${url}` }, { quoted: msg });
    }
  }
};
