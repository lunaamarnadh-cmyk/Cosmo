'use strict';

const { Cosmo } = require('../lib');
const { resolveSongPayload } = require('./audio_setter');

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
      const isActualMenu =
        !content?._rfkMenuAudioSent &&
        bodyText.includes('RFK BOT') &&
        (bodyText.includes('PLUGINS') ||
          bodyText.includes('OWNER') ||
          bodyText.includes('MAIN') ||
          bodyText.includes('LIST')) &&
        !bodyText.includes('Auto Reaction') &&
        !bodyText.includes('Latency');

      if (isActualMenu) {
        const payload = await resolveSongPayload('menu');
        if (payload && payload.buffer) {
          await origSend(
            jid,
            {
              audio: payload.buffer,
              mimetype: payload.mimetype || 'audio/mp4',
              ptt: false,
              _rfkMenuAudioSent: true,
            },
            res ? { quoted: res } : options
          );
        } else {
          const songUrl = (process.env.MENU_SONG || MENU_SONG_URL).trim();
          if (songUrl && /^https?:\/\//i.test(songUrl)) {
            await origSend(
              jid,
              {
                audio: { url: songUrl },
                mimetype: 'audio/mp4',
                ptt: false,
                _rfkMenuAudioSent: true,
              },
              res ? { quoted: res } : options
            );
          }
        }
      }
    } catch (err) {
      console.error('Menu Song Error:', err.message);
    }
    return res;
  };
}

Cosmo({ on: 'ready' }, (sock) => hookMenuSong(sock));
