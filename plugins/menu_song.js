'use strict';

const { Cosmo } = require('../lib');

const MENU_SONG_URL = 'https://cosmo-uploader.onrender.com/dl/dSYlTVQzgxD-';
const hookedSockets = new WeakSet();

function hookMenuSong(sock) {
  if (!sock || hookedSockets.has(sock) || typeof sock.sendMessage !== 'function') return;
  hookedSockets.add(sock);

  const origSend = sock.sendMessage.bind(sock);
  sock.sendMessage = async (jid, content, options) => {
    const res = await origSend(jid, content, options);
    try {
      const bodyText = String(content?.text || content?.caption || '');
      // Only trigger for actual Menu message (must contain MENU / PLUGINS / OWNER list, not status boxes)
      const isActualMenu =
        bodyText.includes('RFK BOT') &&
        (bodyText.includes('PLUGINS') || bodyText.includes('OWNER') || bodyText.includes('MAIN')) &&
        !bodyText.includes('Auto Reaction') &&
        !bodyText.includes('Latency');

      if (isActualMenu) {
        const songUrl = (process.env.MENU_SONG || MENU_SONG_URL).trim();
        if (songUrl && /^https?:\/\//i.test(songUrl)) {
          await origSend(
            jid,
            {
              audio: { url: songUrl },
              mimetype: 'audio/mp4',
              ptt: false,
            },
            res ? { quoted: res } : options
          );
        }
      }
    } catch (_) {}
    return res;
  };
}

Cosmo({ on: 'ready' }, (sock) => hookMenuSong(sock));
