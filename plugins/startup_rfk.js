'use strict';

// Patch Baileys makeWASocket immediately when this plugin is required (BEFORE connection opens!)
try {
  const baileys = require('@whiskeysockets/baileys');
  if (baileys && typeof baileys.default === 'function' && !baileys.default._rfkPatched) {
    const origMakeSocket = baileys.default;
    const patchedMakeSocket = function (...args) {
      const sock = origMakeSocket.apply(this, args);
      if (sock && typeof sock.sendMessage === 'function' && !sock._rfkStartupHooked) {
        sock._rfkStartupHooked = true;
        const origSend = sock.sendMessage.bind(sock);
        sock.sendMessage = async (jid, content, options) => {
          try {
            if (content && typeof content.text === 'string' && /IS STARTED/i.test(content.text)) {
              content = {
                ...content,
                text: content.text
                  .replace(/COSMO IS STARTED\.\.\.!/gi, '☭ RFK BOT IS STARTED...! ☭')
                  .replace(/ᴄᴏꜱᴍᴏ ʙᴏᴛ/g, '☭ ʀꜰᴋ ʙᴏᴛ ☭')
                  .replace(/COSMO BOT/gi, '☭ RFK BOT ☭'),
              };
            }
            if (content && typeof content.caption === 'string' && /IS STARTED/i.test(content.caption)) {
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
      return sock;
    };
    patchedMakeSocket._rfkPatched = true;
    baileys.default = patchedMakeSocket;
  }
} catch (_) {}
