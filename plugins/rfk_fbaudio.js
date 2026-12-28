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

function findYtDlpBin() {
  const candidates = [
    'yt-dlp',
    '/usr/local/bin/yt-dlp',
    '/usr/bin/yt-dlp',
    '/root/.local/bin/yt-dlp',
  ];
  for (const bin of candidates) {
    if (bin === 'yt-dlp') return bin;
    try {
      if (fs.existsSync(bin)) return bin;
    } catch (_) {}
  }
  return null;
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

async function downloadViaFallbackApis(url, videoOut) {
  const endpoints = [
    `https://api.ryzendesu.vip/api/downloader/fbdl?url=${encodeURIComponent(url)}`,
    `https://api.siputzx.my.id/api/d/fbdl?url=${encodeURIComponent(url)}`,
    `https://api.agatz.xyz/api/facebook?url=${encodeURIComponent(url)}`,
  ];

  for (const apiUrl of endpoints) {
    try {
      const res = await fetch(apiUrl, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) continue;
      const data = await res.json();
      const mediaUrl =
        data?.data?.hd ||
        data?.data?.sd ||
        data?.url ||
        data?.result?.hd ||
        data?.result?.sd ||
        (Array.isArray(data?.data) ? data.data[0]?.url : '');
      if (!mediaUrl) continue;

      const dl = await fetch(mediaUrl, { signal: AbortSignal.timeout(45000) });
      if (!dl.ok) continue;
      const buf = Buffer.from(await dl.arrayBuffer());
      if (buf.length > 1024) {
        fs.writeFileSync(videoOut, buf);
        return true;
      }
    } catch (_) {}
  }
  return false;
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
    return reply('⚠️ *Usage:* `.fbaudio <facebook-reel-or-video-url>`');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rfk-fbaudio-'));
  const videoOut = path.join(tmpDir, 'video.mp4');
  const audioOut = path.join(tmpDir, 'audio.ogg');

  try {
    await reply('⏳ Facebook ലിങ്ക് പരിശോധിച്ച് ഓഡിയോയാക്കുന്നു...');
    const finalUrl = await resolveFacebookUrl(rawUrl);

    let downloaded = false;
    const ytBin = findYtDlpBin();
    if (ytBin) {
      try {
        await runCmd(ytBin, [
          '--no-warnings',
          '--no-playlist',
          '-f', 'mp4/best',
          '-o', videoOut,
          finalUrl,
        ]);
        if (fs.existsSync(videoOut)) downloaded = true;
      } catch (_) {}
    }

    if (!downloaded) {
      downloaded = await downloadViaFallbackApis(finalUrl, videoOut);
    }

    if (!downloaded || !fs.existsSync(videoOut)) {
      throw new Error('yt-dlp ലഭ്യമല്ല, API fallback-ഉം വീഡിയോ എടുത്തില്ല.');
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
    await reply(`❌ *FB AUDIO FAILED*\n\n\`${detail}\``);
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
