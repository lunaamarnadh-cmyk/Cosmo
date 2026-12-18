process.env.BOT_URL = process.env.BOT_URL || "https://github.com/lunaamarnadh-cmyk/Cosmo";
const https = require('https');
const { execSync } = require('child_process');

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        family: 4,
        timeout: 15000,
        headers: {
          'User-Agent': 'RFK-BOT-MODS-Updater',
          'Accept': 'application/vnd.github+json'
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(data));
            } catch (e) {
              reject(new Error('JSON parse failed'));
            }
          } else {
            reject(new Error(`GitHub API HTTP ${res.statusCode}`));
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });
    req.on('error', (err) => reject(err));
  });
}

function getRepoInfo() {
  try {
    const remoteUrl = execSync('git config --get remote.origin.url', { encoding: 'utf8' }).trim();
    const branch = execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim() || 'main';
    const localHash = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();

    const match = remoteUrl.match(/github\.com[:/]([^/]+)\/([^/.]+)(?:\.git)?$/i);
    if (!match) return null;

    return {
      owner: match[1],
      repo: match[2],
      branch,
      localHash
    };
  } catch (_) {
    return null;
  }
}

async function sendText(message, text) {
  if (typeof message.reply === 'function') {
    return await message.reply(text);
  }
  const jid = message.jid || message.chat || message.key?.remoteJid;
  if (message.sock && typeof message.sock.sendMessage === 'function' && jid) {
    return await message.sock.sendMessage(jid, { text }, { quoted: message.msg || message });
  }
}

Cosmo(
  {
    pattern: 'update',
    fromMe: true,
    desc: 'Check for bot updates from GitHub via WhatsApp',
    type: 'owner'
  },
  async (message, match) => {
    try {
      const info = getRepoInfo();
      if (!info) {
        await sendText(message, '❌ Git repository വിവരങ്ങൾ കണ്ടെത്താൻ കഴിഞ്ഞില്ല.');
        return;
      }

      const arg = (match || '').trim().toLowerCase();

      if (arg === 'pull') {
        await sendText(message, '⏳ GitHub-ൽ നിന്ന് ഏറ്റവും പുതിയ മാറ്റങ്ങൾ pull ചെയ്യുന്നു...');
        const output = execSync(`git pull origin ${info.branch}`, { encoding: 'utf8' }).trim();
        await sendText(
          message,
          `✅ *Update Pulled*\n\n\`\`\`${output.slice(0, 1200)}\`\`\`\n\nℹ️ Render-ൽ *Manual Deploy → Deploy latest commit* കൂടി ചെയ്യുക.`
        );
        return;
      }

      await sendText(message, '🔍 അപ്‌ഡേറ്റുകൾ ചെക്ക് ചെയ്യുന്നു...');
      const apiUrl = `https://api.github.com/repos/${info.owner}/${info.repo}/commits/${info.branch}`;
      const latest = await fetchJson(apiUrl);

      const remoteHash = latest.sha || '';
      const shortRemote = remoteHash.slice(0, 7);
      const shortLocal = info.localHash.slice(0, 7);
      const commitMsg = (latest.commit?.message || 'No commit message').split('\n')[0];
      const author = latest.commit?.author?.name || 'Unknown';
      const dateStr = latest.commit?.author?.date
        ? new Date(latest.commit.author.date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
        : '';

      if (remoteHash && info.localHash && remoteHash === info.localHash) {
        await sendText(
          message,
          `✅ *Bot Up To Date*\n\n• *Branch:* ${info.branch}\n• *Commit:* \`${shortLocal}\`\n• *Latest:* ${commitMsg}`
        );
      } else {
        await sendText(
          message,
          `🆕 *New Update Available!*\n\n• *Local:* \`${shortLocal}\`\n• *Latest:* \`${shortRemote}\`\n• *Message:* ${commitMsg}\n• *By:* ${author}\n${dateStr ? `• *Time:* ${dateStr}\n` : ''}\n*അപ്‌ഡേറ്റ് ചെയ്യാൻ:*\n1. *.update pull* അയക്കുക (അല്ലെങ്കിൽ Termux-ൽ \`git pull origin ${info.branch}\`)\n2. Render-ൽ *Manual Deploy → Deploy latest commit* ചെയ്യുക.`
        );
      }
    } catch (err) {
      await sendText(message, `❌ Update Check Error: ${err.message || err}`);
    }
  }
);
