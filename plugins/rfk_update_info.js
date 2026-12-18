'use strict';

const { Cosmo } = require('../lib');

const REPO_API =
  process.env.RFK_REPO_COMMITS_API ||
  'https://api.github.com/repos/lunaamarnadh-cmyk/Cosmo/commits/main';
const FEED_URL =
  process.env.RFK_BROADCAST_FEED_URL ||
  'https://raw.githubusercontent.com/lunaamarnadh-cmyk/Cosmo/main/rfk_broadcast.json';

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

async function handleUpdateInfo(ctx) {
  const { sock, msg, jid } = ctx;
  const reply = (text) => sock.sendMessage(jid, { text }, { quoted: msg });

  await reply('⏳ ഏറ്റവും പുതിയ അപ്ഡേറ്റ് പരിശോധിക്കുന്നു...');

  try {
    const [commitData, feedData] = await Promise.allSettled([
      fetchJson(REPO_API),
      fetchJson(FEED_URL),
    ]);

    let commitBlock = '• Commit info: ലഭ്യമല്ല';
    if (commitData.status === 'fulfilled') {
      const c = commitData.value;
      const sha = (c?.sha || '').slice(0, 7);
      const fullMsg = String(c?.commit?.message || '').trim();
      const title = fullMsg.split('\n')[0] || 'No message';
      const author = c?.commit?.author?.name || c?.author?.login || 'Unknown';
      const date = c?.commit?.author?.date || '';
      commitBlock =
        `• Latest Commit: \`${sha}\`\n` +
        `• Last Updated Command/Msg: *${title}*\n` +
        `• Author: ${author}\n` +
        `• Time: ${date}`;
    }

    let feedBlock = '';
    if (feedData.status === 'fulfilled' && feedData.value) {
      const f = feedData.value;
      feedBlock =
        `\n\n📡 *RFK Broadcast Feed*\n` +
        `• ID: \`${f.id || '-'}\`\n` +
        `• Type: ${f.type || 'text'}\n` +
        `• Note: ${f.text || '-'}`;
    }

    await reply(`🔄 *RFK BOT — LATEST UPDATE*\n\n${commitBlock}${feedBlock}`);
  } catch (err) {
    await reply(`❌ അപ്ഡേറ്റ് വിവരങ്ങൾ എടുക്കാൻ കഴിഞ്ഞില്ല: ${err?.message || err}`);
  }
}

const updateInfoCmd = {
  pattern: 'update ?(.*)',
  alias: ['അപ്ഡേറ്റ്', 'latestupdate', 'lastupdate'],
  fromMe: false,
  desc: () => 'Show the latest GitHub commit and last updated command/broadcast',
  type: 'general',
  execute: handleUpdateInfo,
};

Cosmo(
  {
    pattern: updateInfoCmd.pattern,
    alias: updateInfoCmd.alias,
    fromMe: updateInfoCmd.fromMe,
    desc: updateInfoCmd.desc,
    type: updateInfoCmd.type,
  },
  updateInfoCmd.execute
);

module.exports = [updateInfoCmd];
