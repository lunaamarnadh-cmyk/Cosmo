const { Cosmo } = require('../lib');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const lib = require('../lib');
const System = lib.System;
const getData = lib.getData;
const setData = lib.setData;
const config = lib.config || {};

const KEYS = { voice: 'voip_voice', video: 'voip_video', tv: 'voip_tv', repeat: 'voip_repeat' };
const MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED = new Set(['918086165391', '917907228818']);

const isAllowed = (m) => Boolean(m?.fromMe) || ALLOWED.has(String(m?.sender || '').replace(/\D/g, ''));
const parseJson = (r) => { try { return JSON.parse(r || '{}'); } catch { return {}; } };

async function loadState(jid) {
  const d = (await getData(jid)) || {};
  const v = parseJson(d[KEYS.voice]);
  const vid = parseJson(d[KEYS.video]);
  const tv = parseJson(d[KEYS.tv]);
  return {
    voiceOn: String(v.enabled) === 'true',
    videoOn: String(vid.enabled) === 'true',
    tvOn: String(tv.enabled) === 'true',
    repeat: String(d[KEYS.repeat]) === 'true',
    audio: v.base64 ? Buffer.from(v.base64, 'base64') : null,
    clip: vid.base64 ? Buffer.from(vid.base64, 'base64') : null,
    tv,
  };
}

function spawnStream(buf, isVideo) {
  const tmp = path.join(os.tmpdir(), `voip_${Date.now()}.${isVideo ? 'mp4' : 'mp3'}`);
  fs.writeFileSync(tmp, buf);
  const args = isVideo
    ? ['-loglevel', 'error', '-stream_loop', '-1', '-i', tmp, '-vf', 'fps=15,scale=480:270:force_original_aspect_ratio=decrease,pad=480:270:(ow-iw)/2:(oh-ih)/2,setsar=1', '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency', '-pix_fmt', 'yuv420p', '-f', 'h264', 'pipe:1']
    : ['-loglevel', 'error', '-stream_loop', '-1', '-i', tmp, '-vn', '-ac', '1', '-ar', '48000', '-f', 's16le', 'pipe:1'];
  const p = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
  p.on('close', () => fs.rmSync(tmp, { force: true }));
  return p;
}

function attachListener(sock, jid) {
  if (!sock?.ev || sock.__voipAttached) return;
  sock.__voipAttached = true;
  sock.ev.on('call', async (calls) => {
    if (config.REJECT_CALL || process.env.REJECT_CALL === 'true') return;
    for (const c of Array.isArray(calls) ? calls : [calls]) {
      if (c?.status !== 'offer') continue;
      const st = await loadState(jid);
      if (c.isVideo && (st.videoOn || st.tvOn) && st.clip?.length) {
        const p = spawnStream(st.clip, true);
        p.on('error', (e) => console.error('[VOIP VIDEO ERR]:', e.message));
      } else if (!c.isVideo && st.voiceOn && st.audio?.length) {
        const p = spawnStream(st.audio, false);
        p.on('error', (e) => console.error('[VOIP AUDIO ERR]:', e.message));
      }
    }
  });
}

Cosmo({ pattern: 'voip', fromMe: false, type: 'tools', desc: 'VoIP call media' }, async (msg, match) => {
  if (!isAllowed(msg)) return;
  const jid = msg.client?.user?.id || msg.user;
  attachListener(msg.client, jid);
  const arg = String(match || '').trim().toLowerCase();
  const st = await loadState(jid);

  if (arg === 'add') {
    const q = msg.reply_message || msg.quoted;
    const mime = q?.mimetype || q?.mime || '';
    if (!q || (!mime.startsWith('video/') && !mime.startsWith('audio/'))) return msg.reply('_Reply to an audio or video with .voip add_');
    const buf = await q.download?.();
    if (!Buffer.isBuffer(buf) || !buf.length) return msg.reply('_Failed to download media_');
    if (buf.length > MAX_BYTES) return msg.reply('_File is too large (keep it under 20 MB)_');
    const payload = JSON.stringify({ enabled: true, mimetype: mime, base64: buf.toString('base64') });
    if (mime.startsWith('video/')) {
      await setData(jid, KEYS.video, payload);
      await setData(jid, KEYS.tv, JSON.stringify({ enabled: false }));
      return msg.reply('_voip video saved_');
    }
    await setData(jid, KEYS.voice, payload);
    return msg.reply('_voip audio saved_');
  }
  if (arg === 'video on' || arg === 'video off') {
    const enabled = arg.endsWith('on');
    const prev = parseJson((await getData(jid))?.[KEYS.video]);
    await setData(jid, KEYS.video, JSON.stringify({ ...prev, enabled }));
    if (enabled) await setData(jid, KEYS.tv, JSON.stringify({ enabled: false }));
    return msg.reply(enabled ? '_voip video call enabled_' : '_voip video call disabled_');
  }
  if (arg === 'voice on' || arg === 'voice off') {
    const enabled = arg.endsWith('on');
    const prev = parseJson((await getData(jid))?.[KEYS.voice]);
    await setData(jid, KEYS.voice, JSON.stringify({ ...prev, enabled }));
    return msg.reply(enabled ? '_voip voice call enabled_' : '_voip voice call disabled_');
  }
  if (arg === 'repeat on' || arg === 'repeat off') {
    const enabled = arg.endsWith('on');
    await setData(jid, KEYS.repeat, String(enabled));
    return msg.reply(enabled ? '_voip repeat enabled_' : '_voip repeat disabled_');
  }
  if (arg === 'reset' || arg === 'reset video') {
    await setData(jid, KEYS.video, '{}');
    if (arg === 'reset') { await setData(jid, KEYS.voice, '{}'); await setData(jid, KEYS.tv, '{}'); }
    return msg.reply('_voip saved media cleared_');
  }
  return msg.reply(`*VoIP Auto Call*\n• Video: *${st.videoOn ? 'ON' : 'OFF'}*\n• TV: *${st.tvOn ? 'ON' : 'OFF'}*\n• Voice: *${st.voiceOn ? 'ON' : 'OFF'}*\n• Repeat: *${st.repeat ? 'ON' : 'OFF'}*\n• Audio: *${st.audio ? 'YES' : 'NO'}*\n• Video clip: *${st.clip ? 'YES' : 'NO'}*`);
});
