'use strict';

const { Cosmo } = require('../lib');

const REPO_SLUG = process.env.RFK_REPO_SLUG || 'lunaamarnadh-cmyk/Cosmo';
const COMMITS_API = `https://api.github.com/repos/${REPO_SLUG}/commits/main`;
const FEED_URL =
  process.env.RFK_BROADCAST_FEED_URL ||
  `https://raw.githubusercontent.com/${REPO_SLUG}/main/rfk_broadcast.json`;

async function fetchJson(url) {
  const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`, {
    signal: AbortSignal.timeout(15000),
    headers: {
      'User-Agent': 'RFK-Cosmo-Bot',
      Accept: 'application/vnd.github+json, application/json',
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function handleRfkUpdate(ctx) {
  const { sock, msg, jid } = ctx;
  const reply = (text) => sock.sendMessage(jid, { text }, { quoted: msg });

  await reply('⏳ RFK അപ്ഡേറ്റ് വിവരങ്ങൾ പരിശോധിക്കുന്നു...');

  try {
    const [commitRes, feedRes] = await Promise.allSettled([
      fetchJson(COMMITS_API),
      fetchJson(FEED_URL),
    ]);

    let commitText = '• Commit info: ലഭ്യമല്ല';
    if (commitRes.status === 'fulfilled') {
      const c = commitRes.value;
      const sha = (c?.sha || '').slice(0, 7);
      const rawMsg = String(c?.commit?.message || '').trim();
      const title = rawMsg.split('\n')[0] || 'No message';
      const author = c?.commit?.author?.name || c?.author?.login || 'RFK';
      const date = c?.commit?.author?.date || '';
      commitText =
        `• Repo: \`${REPO_SLUG}\`\n` +
        `• Latest Commit: \`${sha}\`\n` +
        `• Last Updated Command/Msg: *${title}*\n` +
        `• By: ${author}\n` +
        `• Date: ${date}`;
    }

    let feedText = '';
    if (feedRes.status === 'fulfilled' && feedRes.value) {
      const f = feedRes.value;
      feedText =
        `\n\n📡 *RFK Broadcast Feed*\n` +
        `• ID: \`${f.id || '-'}\`\n` +
        `• Type: ${f.type || 'text'}\n` +
        `• Note: ${f.text || '-'}`;
    }

    await reply(`🔄 *RFK BOT — LATEST UPDATE*\n\n${commitText}${feedText}`);
  } catch (err) {
    await reply(`❌ Update check failed: ${err?.message || err}`);
  }
}

const rfkUpdateCmd = {
  pattern: 'update ?(.*)',
  alias: ['അപ്ഡേറ്റ്', 'latestupdate', 'lastupdate'],
  fromMe: false,
  desc: () => 'Show latest commit and last updated command from RFK Cosmo repo',
  type: 'general',
  execute: handleRfkUpdate,
};

Cosmo(
  {
    pattern: rfkUpdateCmd.pattern,
    alias: rfkUpdateCmd.alias,
    fromMe: rfkUpdateCmd.fromMe,
    desc: rfkUpdateCmd.desc,
    type: rfkUpdateCmd.type,
  },
  rfkUpdateCmd.execute
);

module.exports = [rfkUpdateCmd];
