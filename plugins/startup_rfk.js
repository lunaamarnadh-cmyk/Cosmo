'use strict';

const { Cosmo } = require('../lib');

const hookedSockets = new WeakSet();

function hookStartupBrand(sock) {
  if (!sock || hookedSockets.has(sock) || typeof sock.sendMessage !== 'function') return;
  hookedSockets.add(sock);

  const origSend = sock.sendMessage.bind(sock);

  sock.sendMessage = async (jid, content, options) => {
    try {
      if (content && typeof content.text === 'string' && content.text.includes('IS STARTED')) {
        content = {
          ...content,
          text: content.text
            .replace(/COSMO IS STARTED\.\.\.!/gi, '☭ RFK BOT IS STARTED...! ☭')
            .replace(/ᴄᴏꜱᴍᴏ ʙᴏᴛ/g, '☭ ʀꜰᴋ ʙᴏᴛ ☭')
            .replace(/COSMO BOT/gi, '☭ RFK BOT ☭'),
        };
      }
      if (content && typeof content.caption === 'string' && content.caption.includes('IS STARTED')) {
        content = {
          ...content,
          caption: content.caption
            .replace(/COSMO IS STARTED\.\.\.!/gi, '☭ RFK BOT IS STARTED...! ☭')
            .replace(/ᴄᴏꜱᴍᴏ ʙᴏᴛ/g, '☭ ʀꜰᴋ ʙᴏᴛ ☭')
            .replace(/COSMO BOT/gi, '☭ RFK BOT ☭'),
        };
      }
    } catch (_) {}

    return await origSend(jid, content, options);
  };
}

Cosmo({ on: 'ready' }, (sock) => hookStartupBrand(sock));
