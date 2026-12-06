const lib = require('../lib/');
let clientUtils = {};
try {
  clientUtils = require('./client/');
} catch (_) {
  clientUtils = {};
}

const isPrivate = typeof lib.isPrivate !== 'undefined' ? lib.isPrivate : false;
const yts = lib.yts;
const YtInfo = lib.YtInfo;
const toAudio = lib.toAudio;
const youtube = lib.youtube;
const config = lib.config || {};

const isUrl =
  clientUtils.isUrl ||
  ((str) => typeof str === 'string' && /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(str.trim()));
const getBuffer = clientUtils.getBuffer;
const AddMp3Meta = clientUtils.AddMp3Meta;
const extractUrlsFromText =
  clientUtils.extractUrlsFromText ||
  ((txt) => (typeof txt === 'string' ? txt.match(/https?:\/\/[^\s]+/gi) || [] : []));

async function replyText(message, text) {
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
    pattern: '(video|ytv)',
    fromMe: isPrivate,
    type: 'download',
    desc: 'YouTube video downloader'
  },
  async (message, match) => {
    try {
      const query = (match || message.reply_message?.text || '').trim();
      if (!query) {
        await replyText(message, 'Give a YouTube video *Url* or *Query*');
        return;
      }
      if (typeof youtube !== 'function' || typeof yts !== 'function') {
        await replyText(message, '❌ YouTube helper functions (`youtube`/`yts`) ലഭ്യമല്ല.');
        return;
      }

      const matchUrl = (await extractUrlsFromText(query))[0];
      if (matchUrl && isUrl(matchUrl)) {
        const { title, url } = await youtube(matchUrl, 'video');
        await replyText(message, `_*downloading ${title}*_`);
        if (typeof message.send === 'function') {
          return await message.send({ url }, { caption: '*made with 🤍*', quoted: message.data }, 'video');
        }
        const sock = message.sock || message.client;
        const jid = message.jid || message.chat || message.key?.remoteJid;
        if (sock && jid) {
          return await sock.sendMessage(jid, { video: { url }, caption: '*made with 🤍*' }, { quoted: message.msg || message });
        }
      } else {
        const result = await yts(query);
        if (!result?.length) {
          await replyText(message, 'No YouTube videos found');
          return;
        }
        const data = await youtube(result[0].url, 'video');
        await replyText(message, `_*downloading ${data.title}*_`);
        if (typeof message.send === 'function') {
          return await message.send({ url: data.url }, { caption: '*made with 🤍*', quoted: message.data }, 'video');
        }
        const sock = message.sock || message.client;
        const jid = message.jid || message.chat || message.key?.remoteJid;
        if (sock && jid) {
          return await sock.sendMessage(jid, { video: { url: data.url }, caption: '*made with 🤍*' }, { quoted: message.msg || message });
        }
      }
    } catch (err) {
      await replyText(message, `❌ Video Error: ${err.message || err}`);
    }
  }
);

Cosmo(
  {
    pattern: 'yta',
    fromMe: isPrivate,
    type: 'download',
    desc: 'YouTube audio downloader'
  },
  async (message, match) => {
    try {
      const query = (match || message.reply_message?.text || '').trim();
      if (!query) {
        await replyText(message, 'Give a YouTube video *Url* or *Query*');
        return;
      }
      if (typeof youtube !== 'function' || typeof yts !== 'function') {
        await replyText(message, '❌ YouTube helper functions (`youtube`/`yts`) ലഭ്യമല്ല.');
        return;
      }

      const matchUrl = (await extractUrlsFromText(query))[0];
      let targetUrl = query;
      let title = 'Audio';
      let authorName = 'YouTube';
      let thumbUrl = null;

      if (matchUrl && isUrl(matchUrl)) {
        targetUrl = matchUrl;
        if (typeof YtInfo === 'function') {
          const info = await YtInfo(matchUrl);
          title = info.title || title;
          authorName = info.author || authorName;
          thumbUrl = info.thumbnail || null;
        }
      } else {
        const first = (await yts(query))[0];
        if (!first) {
          await replyText(message, 'No YouTube songs found');
          return;
        }
        targetUrl = first.url;
        title = first.title || title;
        authorName = first.author?.name || first.author || authorName;
        thumbUrl = first.image || first.thumbnail || null;
      }

      await replyText(message, `_*downloading ${title}*_`);
      const ytOut = await youtube(targetUrl, 'audio');
      const streamUrl = ytOut?.url || ytOut;

      if (typeof getBuffer === 'function' && typeof toAudio === 'function') {
        let aud = await toAudio(await getBuffer(streamUrl), 'mp3');
        if (typeof AddMp3Meta === 'function' && thumbUrl) {
          aud = await AddMp3Meta(aud, await getBuffer(thumbUrl), {
            title,
            body: authorName
          });
        }
        if (typeof message.reply === 'function') {
          return await message.reply(aud, { mimetype: 'audio/mpeg' }, 'audio');
        }
      }

      const sock = message.sock || message.client;
      const jid = message.jid || message.chat || message.key?.remoteJid;
      if (sock && jid) {
        return await sock.sendMessage(
          jid,
          { audio: { url: streamUrl }, mimetype: 'audio/mpeg' },
          { quoted: message.msg || message }
        );
      }
    } catch (err) {
      await replyText(message, `❌ Audio Error: ${err.message || err}`);
    }
  }
);

Cosmo(
  {
    pattern: 'play',
    fromMe: isPrivate,
    desc: 'YouTube video/audio player',
    type: 'download'
  },
  async (message, match) => {
    try {
      const query = (match || '').trim();
      if (!query) {
        await replyText(message, '_Give a *Query* to play the song or video_');
        return;
      }
      if (isUrl(query) && typeof YtInfo === 'function') {
        const matchUrl = (await extractUrlsFromText(query))[0];
        const yt = await YtInfo(matchUrl);
        const txt = `*_${yt.title}_*\n\n\n\`\`\`1.⬢\`\`\` *audio*\n\`\`\`2.⬢\`\`\` *video*\n\n_*Send a number as a reply to download*_`;
        if (typeof message.reply === 'function') {
          return await message.reply({ url: yt.thumbnail }, { caption: txt }, 'image');
        }
      } else if (typeof yts === 'function') {
        const yt = (await yts(query))[0];
        if (!yt) {
          await replyText(message, 'No results found');
          return;
        }
        const txt = `*_${yt.title}_*\n\n\n\`\`\`1.⬢\`\`\` *audio*\n\`\`\`2.⬢\`\`\` *video*\n\n_*Send a number as a reply to download*_`;
        if (typeof message.reply === 'function') {
          return await message.reply({ url: yt.image || yt.thumbnail }, { caption: txt }, 'image');
        }
      }
    } catch (err) {
      await replyText(message, `❌ Play Error: ${err.message || err}`);
    }
  }
);

Cosmo(
  {
    on: 'text',
    fromMe: isPrivate,
    dontAddCommandList: true
  },
  async (message) => {
    try {
      if (message.isBot || !message.quoted) return false;
      if (!message.reply_message?.fromMe || !message.reply_message?.text) return false;
      const body = message.body || '';
      if (!body.includes('⬢')) return false;

      const cleanQuery = body.replace('⬢', '').replace(/[12]/g, '').trim();
      if (!cleanQuery || typeof yts !== 'function' || typeof youtube !== 'function') return false;

      if (body.includes('1')) {
        const ytAudio = (await yts(cleanQuery))[0];
        if (!ytAudio) return false;
        const msg = typeof message.send === 'function'
          ? await message.send(`_*Now playing : ${ytAudio.title} 🎶*_`)
          : null;
        const ytData = await youtube(ytAudio.url, 'audio');
        if (typeof getBuffer === 'function' && typeof toAudio === 'function') {
          let aud = await toAudio(await getBuffer(ytData.url || ytData), 'mp3');
          const audioMeta = (config.AUDIO_DATA || `${ytAudio.title};YouTube;`).split(';');
          if (typeof AddMp3Meta === 'function' && audioMeta[2]) {
            aud = await AddMp3Meta(aud, await getBuffer(audioMeta[2]), {
              title: audioMeta[0] || ytAudio.title,
              body: audioMeta[1] || 'YouTube'
            });
          }
          if (typeof message.reply === 'function') {
            await message.reply(aud, { mimetype: 'audio/mpeg', quoted: msg }, 'audio');
          }
        }
      } else if (body.includes('2')) {
        const data = (await yts(cleanQuery))[0];
        if (!data) return false;
        const q = typeof message.send === 'function'
          ? await message.send(`_*Now playing : ${data.title} 🎶*_`)
          : null;
        const vidData = await youtube(data.url, 'video');
        if (typeof message.send === 'function') {
          return await message.send(
            typeof getBuffer === 'function' ? await getBuffer(vidData.url || vidData) : { url: vidData.url || vidData },
            { caption: `_*${data.title}*_`, quoted: q },
            'video'
          );
        }
      }
    } catch (_) {
      return false;
    }
  }
);

Cosmo(
  {
    pattern: 'yts',
    fromMe: isPrivate,
    desc: 'yt search',
    type: 'search'
  },
  async (message, match) => {
    try {
      const query = (match || '').trim();
      if (!query) {
        await replyText(message, 'Please provide an *Query or Url*');
        return;
      }
      if (isUrl(query) && typeof YtInfo === 'function') {
        const matchUrl = (await extractUrlsFromText(query))[0];
        const yt = await YtInfo(matchUrl);
        const txt = `*_${yt.title}_*\n\n\n\`\`\`1.⬢\`\`\` *audio*\n\`\`\`2.⬢\`\`\` *video*\n\n_*Send a number as a reply to download*_`;
        if (typeof message.reply === 'function') {
          return await message.reply({ url: yt.thumbnail }, { caption: txt }, 'image');
        }
      } else if (typeof yts === 'function' && typeof message.send === 'function') {
        const result = (await yts(query)).slice(0, 12);
        if (!result?.length) {
          await replyText(message, 'No YouTube search results found');
          return;
        }
        const options = result.map((u) => ({ displayText: `${u.title}`, id: `play ${u.url}` }));
        return await message.send(
          `*YouTube Search*\n\n*Query:* ${query}`,
          { values: options, withPrefix: true, participates: [message.sender] },
          'poll'
        );
      }
    } catch (err) {
      await replyText(message, `❌ Search Error: ${err.message || err}`);
    }
  }
);
