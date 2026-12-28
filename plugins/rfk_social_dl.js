"use strict";


const __rfkMod = (() => {
  const rels = ["../lib/nora", "../lib", "../handlers", "../../lib/nora", "../../lib"];
  for (const r of rels) {
    try {
      const m = require(r);
      if (m && (m.Cosmo || m.System || typeof m === "function")) return m;
    } catch (_) {}
  }
  if (global && global.Cosmo) return { Cosmo: global.Cosmo };
  return { Cosmo: (cfg, cb) => { global.__rfkPending = global.__rfkPending || []; global.__rfkPending.push({ cfg, cb }); } };
})();
const Cosmo = __rfkMod.Cosmo || __rfkMod.System || __rfkMod;
const __rfkLib = (() => {
  for (const p of ["../lib", "../../lib", "../src/lib", "./lib"]) {
    try { return require(p); } catch (_) {}
  }
  throw new Error("RFK_LIB_NOT_FOUND");
})();

const GLOBAL_SUDO = ["917907228818", "918086165391"];

function cleanDigits(val) {
  return String(val || "").split(":")[0].split("@")[0].replace(/\D/g, "");
}

function isAuthorized(message) {
  if (message?.isOwner || message?.isSudo || message?.fromMe || message?.key?.fromMe) {
    return true;
  }
  const num = cleanDigits(
    message?.sender || message?.participant || message?.key?.participant || ""
  );
  return GLOBAL_SUDO.some((o) => num === o || num.endsWith(o) || o.endsWith(num));
}

function getQuotedText(msg) {
  const m = msg?.message || {};
  const ext =
    m.extendedTextMessage ||
    m.ephemeralMessage?.message?.extendedTextMessage ||
    {};
  const q = ext?.contextInfo?.quotedMessage;
  if (!q) return "";
  return (
    q.conversation ||
    q.extendedTextMessage?.text ||
    q.imageMessage?.caption ||
    q.videoMessage?.caption ||
    ""
  );
}

function extractUrls(text) {
  return String(text || "").match(/https?:\/\/[^\s<>()]+/gi) || [];
}

function isVideoUrl(url) {
  return /\.(mp4|mov|webm|m4v)(\?|$)/i.test(String(url || ""));
}

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  }
}

async function resolveShareUrl(url) {
  if (!/\/share\//i.test(url)) return url;
  try {
    const res = await fetch(url, { redirect: "follow" });
    return res?.url || url;
  } catch (_) {
    return url;
  }
}

function normalizeMediaList(payload) {
  const items = [];
  const pushItem = (u) => {
    if (!u) return;
    const url = typeof u === "string" ? u : u.url || u.video || u.image || "";
    if (/^https?:\/\//i.test(url) && !items.some((x) => x.url === url)) {
      items.push({ url, isVideo: Boolean(u?.isVideo) || isVideoUrl(url) });
    }
  };

  const candidates = [
    payload?.result,
    payload?.data,
    payload?.media,
    payload?.downloads,
    payload,
  ];

  for (const c of candidates) {
    if (!c) continue;
    if (Array.isArray(c)) {
      for (const entry of c) pushItem(entry);
    } else if (typeof c === "object") {
      pushItem(c.video_url || c.video || c.hd || c.sd);
      if (Array.isArray(c.url)) c.url.forEach(pushItem);
      else pushItem(c.url);
      if (Array.isArray(c.media)) c.media.forEach(pushItem);
      if (Array.isArray(c.items)) c.items.forEach(pushItem);
    }
  }
  return items;
}

async function fetchInstaMedia(igUrl) {
  const endpoints = [
    `https://api.davidcyriltech.my.id/instagram?url=${encodeURIComponent(igUrl)}`,
    `https://api.siputzx.my.id/api/d/igdl?url=${encodeURIComponent(igUrl)}`,
  ];
  for (const ep of endpoints) {
    const json = await fetchJsonSafe(ep);
    const list = normalizeMediaList(json);
    if (list.length) return list;
  }
  return [];
}

async function fetchThreadsMedia(threadsUrl) {
  const endpoints = [
    `https://api.siputzx.my.id/api/d/threads?url=${encodeURIComponent(threadsUrl)}`,
    `https://api.davidcyriltech.my.id/threads?url=${encodeURIComponent(threadsUrl)}`,
  ];
  for (const ep of endpoints) {
    const json = await fetchJsonSafe(ep);
    const list = normalizeMediaList(json);
    if (list.length) return list;
  }
  return [];
}

async function sendMediaBatch(sock, jid, quoteMsg, list, label) {
  const maxSend = Math.min(list.length, 6);
  for (let i = 0; i < maxSend; i++) {
    const item = list[i];
    const caption = `☭ *RFK BOT • ${label}* (${i + 1}/${list.length})`;
    try {
      if (item.isVideo) {
        await sock.sendMessage(
          jid,
          { video: { url: item.url }, mimetype: "video/mp4", caption },
          { quoted: i === 0 ? quoteMsg : undefined }
        );
      } else {
        await sock.sendMessage(
          jid,
          { image: { url: item.url }, caption },
          { quoted: i === 0 ? quoteMsg : undefined }
        );
      }
    } catch (_) {
      await sock.sendMessage(
        jid,
        { text: `${caption}\n🔗 ${item.url}` },
        { quoted: i === 0 ? quoteMsg : undefined }
      );
    }
  }
}

// 1. INSTA
Cosmo(
  {
    pattern: "insta ?([\\s\\S]*)",
    alias: ["ig", "igdl"],
    fromMe: false,
    type: "download",
    desc: "Instagram post/reel downloader",
  },
  async (message, match) => {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (!sock || !jid) return;

    const raw = String(match || message.match || "").trim() || getQuotedText(message.msg || message);
    let url = extractUrls(raw).find((u) => /instagram\.com/i.test(u)) || "";
    if (!url) return await message.reply("*Please provide a valid Instagram URL*\n_Example: .insta https://www.instagram.com/reel/..._");

    await message.reply("⏳ *Fetching Instagram media...*");
    url = await resolveShareUrl(url);
    const list = await fetchInstaMedia(url);
    if (!list.length) return await message.reply("*Could not fetch Instagram media.*");

    await sendMediaBatch(sock, jid, message.msg || message, list, "IG DL");
    return await message.reply("*Done ♥️*");
  }
);

// 2. STORY
Cosmo(
  {
    pattern: "story ?([\\s\\S]*)",
    alias: ["igstory"],
    fromMe: false,
    type: "download",
    desc: "Instagram story downloader",
  },
  async (message, match) => {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (!sock || !jid) return;

    let raw = String(match || message.match || "").trim() || getQuotedText(message.msg || message);
    if (!raw) return await message.reply("*Example: .story username/link*");

    let url = extractUrls(raw).find((u) => /instagram\.com/i.test(u)) || "";
    if (!url) {
      const user = raw.replace(/^@/, "").split(/\s+/)[0];
      url = `https://www.instagram.com/stories/${encodeURIComponent(user)}/`;
    }

    await message.reply("⏳ *Fetching Instagram story...*");
    url = await resolveShareUrl(url);
    const list = await fetchInstaMedia(url);
    if (!list.length) return await message.reply("*No story media found*");

    await sendMediaBatch(sock, jid, message.msg || message, list, "STORY DL");
    return await message.reply("*Done ♥️*");
  }
);

// 3. THREADS
Cosmo(
  {
    pattern: "threads ?([\\s\\S]*)",
    alias: ["thread"],
    fromMe: false,
    type: "download",
    desc: "Threads media downloader",
  },
  async (message, match) => {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (!sock || !jid) return;

    const raw = String(match || message.match || "").trim() || getQuotedText(message.msg || message);
    const url = extractUrls(raw).find((u) => /threads\.(com|net)/i.test(u)) || "";
    if (!url) return await message.reply("*Provide a valid Threads URL*\n_Example: .threads https://www.threads.net/..._");

    await message.reply("⏳ *Fetching Threads media...*");
    const list = await fetchThreadsMedia(url);
    if (!list.length) return await message.reply("*No media found*");

    await sendMediaBatch(sock, jid, message.msg || message, list, "THREADS DL");
    return await message.reply("*Done ♥️*");
  }
);
