'use strict';

const fs = require('fs');
const path = require('path');
const { Cosmo } = require('../lib');
let downloadContentFromMessage = null;
try { ({ downloadContentFromMessage } = require('@whiskeysockets/baileys')); } catch (_) {}

const STATE_FILE = path.join(__dirname, '..', 'lib', 'rfk_voicemail_state.json');
const CUSTOM_AUDIO = path.join(__dirname, '..', 'lib', 'rfk_voicemail_custom.mp3');
const DEFAULT_AUDIO = path.join(__dirname, '..', 'plugins', 'assets', 'voicemail.mp3');

function readState() {
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    return {
      active: Boolean(raw?.active),
      mimetype: raw?.mimetype || 'audio/mpeg',
      ptt: Boolean(raw?.ptt),
      customPath: raw?.customPath || null,
      audioUrl: raw?.audioUrl || null,
    };
  } catch {
    return { active: false, mimetype: 'audio/mpeg', ptt: false, customPath: null, audioUrl: null };
  }
}

function writeState(state) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n', 'utf8');
}

async function sendVoiceMailAudio(sock, jid, quotedMsg = null) {
  const state = readState();
  const opts = quotedMsg ? { quoted: quotedMsg } : undefined;

  if (state.customPath && fs.existsSync(state.customPath)) {
    const isOgg = String(state.mimetype).includes('ogg') || state.customPath.endsWith('.ogg');
    await sock.sendMessage(
      jid,
      {
        audio: fs.readFileSync(state.customPath),
        mimetype: isOgg ? 'audio/ogg; codecs=opus' : state.mimetype || 'audio/mpeg',
        ptt: Boolean(state.ptt),
      },
      opts
    );
    return 'custom';
  }

  const url = state.audioUrl || process.env.RFK_VOICEMAIL_AUDIO_URL;
  if (url) {
    const isOgg = /\.ogg(\?|$)/i.test(url);
    await sock.sendMessage(
      jid,
      {
        audio: { url },
        mimetype: isOgg ? 'audio/ogg; codecs=opus' : 'audio/mpeg',
        ptt: Boolean(state.ptt),
      },
      opts
    );
    return 'url';
  }

  if (fs.existsSync(DEFAULT_AUDIO)) {
    await sock.sendMessage(
      jid,
      {
        audio: fs.readFileSync(DEFAULT_AUDIO),
        mimetype: 'audio/mpeg',
        ptt: Boolean(state.ptt),
      },
      opts
    );
    return 'default';
  }

  return null;
}

Cosmo(
  {
    pattern: 'voicemail ?(.*)',
    alias: ['വോയിസ്മെയിൽ'],
    fromMe: true,
    desc: '☭ RFK BOT ☭ voicemail toggle, audio URL/reply setter & test',
    type: 'manage',
  },
  async (ctx) => {
    const { sock, msg, jid, match } = ctx;
    const rawArg = String(match?.[1] || '').trim();
    const lower = rawArg.toLowerCase();
    const state = readState();

    if (lower === 'on' || lower === 'active') {
      writeState({ ...state, active: true });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Enabled* (RFK BOT)' }, { quoted: msg });
      return;
    }

    if (lower === 'off' || lower === 'disable') {
      writeState({ ...state, active: false });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Disabled* (RFK BOT)' }, { quoted: msg });
      return;
    }

    if (lower === 'ptt on' || lower === 'ptt off') {
      const ptt = lower === 'ptt on';
      writeState({ ...state, ptt });
      await sock.sendMessage(jid, { text: `☭ *Voice Mail PTT:* ${ptt ? 'ON' : 'OFF'}` }, { quoted: msg });
      return;
    }

    if (lower.startsWith('audio ') || lower.startsWith('url ')) {
      const url = rawArg.replace(/^(audio|url)\s+/i, '').trim();
      if (!/^https?:\/\//i.test(url)) {
        await sock.sendMessage(jid, { text: '⚠️ ശരിയായ `https://` ഓഡിയോ ലിങ്ക് നൽകുക.' }, { quoted: msg });
        return;
      }
      writeState({ ...state, audioUrl: url, customPath: null });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Audio URL Updated*' }, { quoted: msg });
      return;
    }

    if (lower === 'reset') {
      writeState({ active: state.active, mimetype: 'audio/mpeg', ptt: false, customPath: null, audioUrl: null });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Reset to Default*' }, { quoted: msg });
      return;
    }

    if (lower === 'test') {
      const source = await sendVoiceMailAudio(sock, jid, msg);
      if (!source) {
        await sock.sendMessage(jid, { text: '⚠️ ഓഡിയോ ഫയലോ URL-ഓ കണ്ടെത്താനായില്ല.' }, { quoted: msg });
      }
      return;
    }

    const quoted = msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const audioMsg = quoted?.audioMessage || msg?.message?.audioMessage;
    if (audioMsg && typeof sock.downloadMediaMessage === 'function') {
      const target = quoted?.audioMessage
        ? {
            key: {
              remoteJid: jid,
              id: msg.message.extendedTextMessage.contextInfo.stanzaId,
              participant: msg.message.extendedTextMessage.contextInfo.participant,
            },
            message: quoted,
          }
        : msg;

      let media;
      if (typeof sock.downloadMediaMessage === "function") {
        media = await sock.downloadMediaMessage(target, "buffer");
      } else if (downloadContentFromMessage) {
        const stream = await downloadContentFromMessage(audioMsg, "audio");
        const chunks = [];
        for await (const chunk of stream) chunks.push(Buffer.from(chunk));
        media = Buffer.concat(chunks);
      } else {
        await sock.sendMessage(jid, { text: "⚠️ Media downloader ലഭ്യമല്ല. `voicemail audio <URL>` ഉപയോഗിക്കുക." }, { quoted: msg });
        return;
      }
      const buf = Buffer.isBuffer(media) ? media : Buffer.from(media);
      const mime = audioMsg.mimetype || 'audio/mpeg';
      const ext = mime.includes('ogg') ? '.ogg' : '.mp3';
      const outPath = path.join(__dirname, '..', 'lib', `rfk_voicemail_custom${ext}`);
      fs.writeFileSync(outPath, buf);
      writeState({
        active: state.active,
        mimetype: mime,
        ptt: Boolean(audioMsg.ptt),
        customPath: outPath,
        audioUrl: null,
      });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Audio Updated (From Reply)*' }, { quoted: msg });
      return;
    }

    const hasCustom = state.customPath && fs.existsSync(state.customPath);
    const hasUrl = Boolean(state.audioUrl || process.env.RFK_VOICEMAIL_AUDIO_URL);
    const hasDefault = fs.existsSync(DEFAULT_AUDIO);

    await sock.sendMessage(
      jid,
      {
        text:
          `╭━━━〔 ☭ 𝐑𝐅𝐊 𝐁𝐎𝐓 ☭ 〕━━━┈⊷\n` +
          `┃ *Status* : ${state.active ? 'ACTIVE' : 'OFF'}\n` +
          `┃ *PTT*    : ${state.ptt ? 'ON (Voice Note)' : 'OFF (Audio)'}\n` +
          `┃ *Audio*  : ${hasCustom ? 'Custom File' : hasUrl ? 'URL' : hasDefault ? 'Default mp3' : 'Not found'}\n` +
          `╰━━━━━━━━━━━━━━━┈⊷\n` +
          `• \`voicemail on\` / \`off\`\n` +
          `• \`voicemail audio <URL>\`\n` +
          `• \`voicemail ptt on\` / \`ptt off\`\n` +
          `• \`voicemail test\`\n` +
          `• ഓഡിയോയ്ക്ക് റിപ്ലൈ ചെയ്ത് \`voicemail\``,
      },
      { quoted: msg }
    );
  }
);

module.exports = { readState, sendVoiceMailAudio, CUSTOM_AUDIO };
