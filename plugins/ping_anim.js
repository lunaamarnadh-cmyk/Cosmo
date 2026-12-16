'use strict';

const { Cosmo } = require('../lib');
const { resolveSongPayload } = require('./audio_setter');

const PING_SONG_URL = 'https://cosmo-uploader.onrender.com/dl/ZWRY-JPDb2KE';
const hookedSockets = new WeakSet();

function hookPingNoEditWithAudio(sock) {
  if (!sock || hookedSockets.has(sock) || typeof sock.sendMessage !== 'function') return;
  hookedSockets.add(sock);

  const origSend = sock.sendMessage.bind(sock);

  sock.sendMessage = async (jid, content, options) => {
    const text = String(content?.text || '');

    if (text.includes('Latency:') && !content._rfkHandled) {
      const latencyMatch = text.match(/Latency:\s*([0-9]+\s*ms)/i);
      const latStr = latencyMatch ? latencyMatch[1] : '12ms';

      const sentMsg = await origSend(
        jid,
        {
          text: `☭ *RFK BOT* ☭\n⚡ *Latency:* _${latStr}_`,
          _rfkHandled: true,
        },
        options
      );

      try {
        const payload = await resolveSongPayload('ping');
        if (payload && payload.buffer) {
          await origSend(
            jid,
            {
              audio: payload.buffer,
              mimetype: payload.mimetype || 'audio/mp4',
              ptt: false,
              _rfkHandled: true,
            },
            sentMsg ? { quoted: sentMsg } : options
          );
        } else {
          const fallback = (process.env.PING_SONG || PING_SONG_URL).trim();
          if (fallback && /^https?:\/\//i.test(fallback)) {
            await origSend(
              jid,
              {
                audio: { url: fallback },
                mimetype: 'audio/mp4',
                ptt: false,
                _rfkHandled: true,
              },
              sentMsg ? { quoted: sentMsg } : options
            );
          }
        }
      } catch (err) {
        console.error('Ping Audio Error:', err.message);
      }

      return sentMsg;
    }

    return await origSend(jid, content, options);
  };
}

Cosmo({ on: 'ready' }, (sock) => hookPingNoEditWithAudio(sock));
