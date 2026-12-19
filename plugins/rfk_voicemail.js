'use strict';

const fs = require('fs');
const path = require('path');
const { Cosmo } = require('../lib');

const STATE_FILE = path.join(__dirname, '..', 'lib', 'rfk_voicemail_state.json');
const DEFAULT_AUDIO = path.join(__dirname, '..', 'plugins', 'assets', 'voicemail.mp3');

function readState() {
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    return {
      active: Boolean(raw?.active),
      mimetype: raw?.mimetype || 'audio/mpeg',
      customPath: raw?.customPath || null,
    };
  } catch {
    return { active: false, mimetype: 'audio/mpeg', customPath: null };
  }
}

function writeState(state) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n', 'utf8');
}

Cosmo(
  {
    pattern: 'voicemail ?(.*)',
    alias: ['വോയിസ്മെയിൽ'],
    fromMe: true,
    desc: '☭ RFK BOT ☭ voicemail toggle & audio setter (Cosmo port)',
    type: 'manage',
  },
  async (ctx) => {
    const { sock, msg, jid, match } = ctx;
    const arg = String(match?.[1] || '').trim().toLowerCase();
    const state = readState();

    if (arg === 'on' || arg === 'active') {
      writeState({ ...state, active: true });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Enabled* (RFK BOT)' }, { quoted: msg });
      return;
    }

    if (arg === 'off' || arg === 'disable') {
      writeState({ ...state, active: false });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Disabled* (RFK BOT)' }, { quoted: msg });
      return;
    }

    if (arg === 'reset') {
      writeState({ active: state.active, mimetype: 'audio/mpeg', customPath: null });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Reset to Default*' }, { quoted: msg });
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

      const media = await sock.downloadMediaMessage(target, 'buffer');
      const buf = Buffer.isBuffer(media) ? media : Buffer.from(media);
      const outPath = path.join(__dirname, '..', 'lib', 'rfk_voicemail_custom.mp3');
      fs.writeFileSync(outPath, buf);
      writeState({
        active: state.active,
        mimetype: audioMsg.mimetype || 'audio/mpeg',
        customPath: outPath,
      });
      await sock.sendMessage(jid, { text: '☭ *Voice Mail Audio Updated*' }, { quoted: msg });
      return;
    }

    const hasDefault = fs.existsSync(DEFAULT_AUDIO);
    const hasCustom = state.customPath && fs.existsSync(state.customPath);
    await sock.sendMessage(
      jid,
      {
        text:
          `╭━━━〔 ☭ 𝐑𝐅𝐊 𝐁𝐎𝐓 ☭ 〕━━━┈⊷\n` +
          `┃ *Status* : ${state.active ? 'ACTIVE' : 'OFF'}\n` +
          `┃ *Audio*  : ${hasCustom ? 'Custom' : hasDefault ? 'Default mp3' : 'Not found'}\n` +
          `╰━━━━━━━━━━━━━━━┈⊷\n` +
          `• \`voicemail on\` / \`off\`\n` +
          `• \`voicemail reset\`\n` +
          `• ഓഡിയോയ്ക്ക് റിപ്ലൈ ചെയ്ത് \`voicemail\``,
      },
      { quoted: msg }
    );
  }
);
