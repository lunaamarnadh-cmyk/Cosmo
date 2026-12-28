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

function extractFbUrl(text) {
  const match = String(text || "").match(
    /https?:\/\/(?:www\.|m\.|web\.|mbasic\.)?(?:facebook\.com|fb\.watch|fb\.com)\/[^\s]+/i
  );
  return match ? match[0] : "";
}

async function fetchFbVideo(fbUrl) {
  const endpoints = [
    `https://api.davidcyriltech.my.id/facebook2?url=${encodeURIComponent(fbUrl)}`,
    `https://api.siputzx.my.id/api/d/facebook?url=${encodeURIComponent(fbUrl)}`,
  ];

  for (const apiUrl of endpoints) {
    try {
      const res = await fetch(apiUrl);
      if (!res.ok) continue;
      const json = await res.json();

      // Format 1: { result: { hd, sd } } or { result: { downloads: [...] } }
      const r = json?.result || json?.data || json;
      if (r?.hd || r?.sd) {
        return { hd: r.hd || "", sd: r.sd || "" };
      }
      if (Array.isArray(r?.downloads) && r.downloads.length) {
        const hd = r.downloads.find((d) => /hd|720|1080/i.test(d.quality || ""))?.url || "";
        const sd = r.downloads.find((d) => /sd|360|480/i.test(d.quality || ""))?.url || r.downloads[0]?.url || "";
        if (hd || sd) return { hd, sd };
      }
      if (Array.isArray(r?.data) && r.data.length) {
        const hd = r.data.find((d) => /hd|720/i.test(d.resolution || ""))?.url || "";
        const sd = r.data.find((d) => /sd|360/i.test(d.resolution || ""))?.url || r.data[0]?.url || "";
        if (hd || sd) return { hd, sd };
      }
    } catch (_) {}
  }
  return null;
}

Cosmo(
  {
    pattern: "fb ?([\\s\\S]*)",
    alias: ["facebook", "fbdl"],
    fromMe: false,
    type: "download",
    desc: "Download public Facebook videos",
  },
  async (message, match) => {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (!sock || !jid) return;

    // ഓണർ/സൂഡോ അല്ലെങ്കിൽ മറ്റ് യൂസർമാർക്കും ഉപയോഗിക്കാം (ആവശ്യമെങ്കിൽ താഴെയുള്ള വരി അൺകമന്റ് ചെയ്യാം)
    // if (!isAuthorized(message)) return;

    const rawText = String(match || message.match || "").trim() || getQuotedText(message.msg || message);
    const fbUrl = extractFbUrl(rawText);

    if (!fbUrl) {
      return await message.reply(
        "*Need a Facebook public media link*\n_Example: .fb https://fb.watch/..._\n*NOTE: Only public videos*"
      );
    }

    await message.reply("⏳ *Fetching Facebook video...*");

    const result = await fetchFbVideo(fbUrl);
    if (!result || (!result.hd && !result.sd)) {
      return await message.reply("*Could not fetch video. Please check the link or try again later.*");
    }

    const wantSd = /\bsd\b/i.test(rawText);
    const videoUrl = wantSd ? (result.sd || result.hd) : (result.hd || result.sd);
    const qualityLabel = videoUrl === result.hd ? "HD" : "SD";

    try {
      await sock.sendMessage(
        jid,
        {
          video: { url: videoUrl },
          mimetype: "video/mp4",
          caption: `☭ *RFK BOT • FB DOWNLOADER*\n🎬 *Quality:* ${qualityLabel}`,
        },
        { quoted: message.msg || message }
      );
    } catch (err) {
      return await message.reply(`❌ *Download failed:* ${err?.message || err}\n\n🔗 Direct Link: ${videoUrl}`);
    }
  }
);
