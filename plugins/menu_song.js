'use strict';

const { Cosmo } = require('../lib');

const MENU_SONG_URL = 'https://cosmo-uploader.onrender.com/dl/dSYlTVQzgxD-';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hookedSockets = new WeakSet();

async function fetchAudioBuffer(url) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const arr = await res.arrayBuffer();
  return Buffer.from(arr);
}

function hookMenuAnimAndSong(sock) {
  if (!sock || hookedSockets.has(sock) || typeof sock.sendMessage !== 'function') return;
  hookedSockets.add(sock);

  const origSend = sock.sendMessage.bind(sock);

  sock.sendMessage = async (jid, content, options) => {
    const bodyText = String(content?.text || content?.caption || '');

    const isActualMenu =
      !content?._rfkMenuDone &&
      (bodyText.includes('RFK BOT') || bodyText.toUpperCase().includes('MENU')) &&
      (bodyText.includes('PLUGINS') ||
        bodyText.includes('OWNER') ||
        bodyText.includes('MAIN') ||
        bodyText.includes('LIST') ||
        bodyText.includes('CMD')) &&
      !bodyText.includes('Auto Reaction') &&
      !bodyText.includes('Latency');

    if (isActualMenu) {
      const frames = [
        `☭ *RFK BOT* ☭\n📜 _Loading menu..._ [▰▱▱▱▱] 25%`,
        `☭ *RFK BOT* ☭\n📜 _Loading menu..._ [▰▰▱▱▱] 55%`,
        `☭ *RFK BOT* ☭\n📜 _Loading menu..._ [▰▰▰▰▱] 85%`,
      ];

      let targetMsg = null;

      try {
        targetMsg = await origSend(jid, { text: frames[0], _rfkMenuDone: true }, options);
        if (targetMsg && targetMsg.key) {
          for (let i = 1; i < frames.length; i++) {
            await sleep(260);
            try {
              await origSend(jid, {
                text: frames[i],
                edit: targetMsg.key,
                _rfkMenuDone: true,
              });
            } catch (_) {
              break;
            }
          }
          await sleep(260);
          const finalPayload = {
            ...content,
            edit: targetMsg.key,
            _rfkMenuDone: true,
          };
          delete finalPayload.audio;
          await origSend(jid, finalPayload, options);
        } else {
          targetMsg = await origSend(jid, { ...content, _rfkMenuDone: true }, options);
        }
      } catch (_) {
        targetMsg = await origSend(jid, { ...content, _rfkMenuDone: true }, options);
      }

      const songUrl = (process.env.MENU_SONG || MENU_SONG_URL).trim();
      if (songUrl && /^https?:\/\//i.test(songUrl)) {
        try {
          const audioBuf = await fetchAudioBuffer(songUrl);
          await origSend(
            jid,
            {
              audio: audioBuf,
              mimetype: 'audio/mp4',
              ptt: false,
              _rfkMenuDone: true,
            },
            targetMsg ? { quoted: targetMsg } : options
          );
        } catch (_) {
          try {
            await origSend(
              jid,
              {
                audio: { url: songUrl },
                mimetype: 'audio/mp4',
                ptt: false,
                _rfkMenuDone: true,
              },
              targetMsg ? { quoted: targetMsg } : options
            );
          } catch (err) {
            console.error('Menu Song Error:', err.message);
          }
        }
      }

      return targetMsg;
    }

    return await origSend(jid, content, options);
  };
}

Cosmo({ on: 'ready' }, (sock) => hookMenuAnimAndSong(sock));
