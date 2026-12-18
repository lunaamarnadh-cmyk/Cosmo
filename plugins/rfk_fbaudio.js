'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { Cosmo } = require('../lib');

const FB_REGEX = /(https?:\/\/(?:www\.|m\.|web\.)?(?:facebook\.com|fb\.watch)\/[^\s]+)/i;

function runCmd(bin, args, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        err.stderr = stderr;
        return reject(err);
      }
      resolve({ stdout, stderr });
    });
  });
}

async function resolveFacebookUrl(rawUrl) {
  try {
    if (typeof fetch === 'function') {
      const res = await fetch(rawUrl, {
        redirect: 'follow',
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (res && res.url) return res.url;
    }
  } catch (_) {}
  return rawUrl;
}

function extractUrlFromMessage(ctx, msg) {
  const matchText = String(ctx.match || '').trim();
  const m = msg?.message || {};
  const ext = m.extendedTextMessage || m.ephemeralMessage?.message?.extendedTextMessage;
  const quotedText =
    ext?.contextInfo?.quotedMessage?.conversation ||
    ext?.contextInfo?.quotedMessage?.extendedTextMessage?.text ||
    '';
  const body =
    m.conversation ||
    ext?.text ||
    m.ephemeralMessage?.message?.conversation ||
    '';

  const combined = `${matchText} ${body} ${quotedText}`;
  const found = combined.match(FB_REGEX);
  return found ? found[1] : '';
}

async function handleFbAudio(ctx) {
  const { sock, msg, jid } = ctx;
  const reply = (text) => sock.sendMessage(jid, { text }, { quoted: msg });

  const rawUrl = extractUrlFromMessage(ctx, msg);
  if (!rawUrl) {
    return reply('⚠️ *Usage:* `.fbaudio <facebook-reel-or-video-url>` (അല്ലെങ്കിൽ ലിങ്കിന് reply ചെയ്ത് `.fbaudio`)');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rfk-fbaudio-'));
  const videoOut = path.join(tmpDir, 'video.mp4');
  const audioOut = path.join(tmpDir, 'audio.ogg');

  try {
    await reply('⏳ Facebook ലിങ്ക് പരിശോധിച്ച് ഓഡിയോയാക്കുന്നു...');
    const finalUrl = await resolveFacebookUrl(rawUrl);

    // Try yt-dlp first (handles share/r reels better than stale third-party JSON APIs)
    await runCmd('yt-dlp', [
      '--no-warnings',
      '--no-playlist',
      '-f', 'mp4/best',
      '-o', videoOut,
      finalUrl,
    ]);

    if (!fs.existsSync(videoOut)) {
      const files = fs.readdirSync(tmpDir).filter((f) => f.startsWith('video'));
      if (!files.length) throw new Error('Facebook വീഡിയോ ഡൗൺലോഡ് ചെയ്യാൻ കഴിഞ്ഞില്ല (Private/login-walled reel ആകാം).');
      fs.renameSync(path.join(tmpDir, files[0]), videoOut);
    }

    await runCmd('ffmpeg', [
      '-y',
      '-i', videoOut,
      '-vn',
      '-c:a', 'libopus',
      '-b:a', '96k',
      audioOut,
    ]);

    const audioBuf = fs.readFileSync(audioOut);
    await sock.sendMessage(
      jid,
      {
        audio: audioBuf,
        mimetype: 'audio/ogg; codecs=opus',
        ptt: false,
      },
      { quoted: msg }
    );
  } catch (err) {
    const detail = (err?.stderr || err?.message || 'Unknown error').toString().slice(0, 300);
    await reply(`❌ *FB AUDIO FAILED*\n\n\`${detail}\`\n\n💡 Render/Termux-ൽ \`yt-dlp\`-ഉം \`ffmpeg\`-ഉം ഇൻസ്റ്റാൾ ചെയ്തിട്ടുണ്ടോ എന്ന് പരിശോധിക്കുക.`);
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch (_) {}
  }
}

const fbAudioCmd = {
  pattern: 'fbaudio ?(.*)',
  alias: ['fbmp3', 'fba'],
  fromMe: false,
  desc: () => 'Download a Facebook video/reel and send it as audio',
  type: 'downloader',
  execute: handleFbAudio,
};

Cosmo(
  {
    pattern: fbAudioCmd.pattern,
    alias: fbAudioCmd.alias,
    fromMe: fbAudioCmd.fromMe,
    desc: fbAudioCmd.desc,
    type: fbAudioCmd.type,
  },
  fbAudioCmd.execute
);

module.exports = [fbAudioCmd];
