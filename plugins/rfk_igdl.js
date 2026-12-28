const { execFile } = require("child_process");
const fs = require("fs");
const path = require("path");
const { Cosmo } = require("../lib");

function cleanInstaUrl(raw) {
  const m = String(raw || "").match(/https?:\/\/(?:www\.)?instagram\.com\/(?:reel|reels|p|tv|share\/r|share\/v)\/[^\s?&#]+/i);
  if (!m) return null;
  let u = m[0];
  if (!u.endsWith("/")) u += "/";
  return u;
}

function runYtDlp(args, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    execFile("yt-dlp", args, { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error((stderr || err.message || "yt-dlp failed").trim()));
      else resolve({ stdout, stderr });
    });
  });
}

async function fetchViaApis(cleanUrl) {
  const endpoints = [
    "https://api.ryzendesu.vip/api/downloader/igdl?url=" + encodeURIComponent(cleanUrl),
    "https://api.siputzx.my.id/api/d/igdl?url=" + encodeURIComponent(cleanUrl),
    "https://delirius-apiofc.vercel.app/download/instagram?url=" + encodeURIComponent(cleanUrl)
  ];

  for (const ep of endpoints) {
    try {
      const res = await fetch(ep, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) continue;
      const data = await res.json();
      const raw = JSON.stringify(data);
      const matches = [...raw.matchAll(/https?:\/\/[^"\s\\]+\.mp4[^"\s\\]*/gi)].map((x) =>
        x[0].replace(/\\u0026/g, "&")
      );
      if (matches.length) return matches[0];

      const list = data?.data || data?.result || data?.url || [];
      if (Array.isArray(list) && list[0]?.url) return list[0].url;
      if (typeof data?.url === "string") return data.url;
    } catch {}
  }
  return null;
}

const igCmd = {
  pattern: "ig",
  alias: ["igdl", "reel", "insta"],
  fromMe: true,
  type: "downloader",
  desc: () => "Download Instagram reel/video with API + yt-dlp fallback",
  async execute(ctx) {
    const sock = ctx.sock || ctx.conn;
    const msg = ctx.msg || ctx;
    const jid = ctx.jid || msg.key?.remoteJid;
    const reply = ctx.reply || ((text) => sock.sendMessage(jid, { text }, { quoted: msg }));

    const body =
      ctx.body ||
      msg.message?.conversation ||
      msg.message?.extendedTextMessage?.text ||
      msg.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation ||
      "";

    const cleanUrl = cleanInstaUrl(body);
    if (!cleanUrl) {
      return reply("❌ *Usage:* `ig <instagram-reel-url>`");
    }

    const waitMsg = await sock.sendMessage(jid, { text: "⏳ *Downloading Instagram media...*" }, { quoted: msg });
    const id = Date.now();
    const outTemplate = path.join("/tmp", "ig_" + id + ".%(ext)s");

    try {
      let downloaded = false;
      try {
        await runYtDlp(["--no-warnings", "-f", "mp4/best", "-o", outTemplate, cleanUrl]);
        const files = fs.readdirSync("/tmp").filter((f) => f.startsWith("ig_" + id + "."));
        if (files.length) {
          const filePath = path.join("/tmp", files[0]);
          const buf = fs.readFileSync(filePath);
          await sock.sendMessage(jid, { video: buf, mimetype: "video/mp4", caption: "_*Downloaded via RFK IG*_" }, { quoted: msg });
          for (const f of files) { try { fs.unlinkSync(path.join("/tmp", f)); } catch {} }
          downloaded = true;
        }
      } catch {}

      if (!downloaded) {
        const mediaUrl = await fetchViaApis(cleanUrl);
        if (!mediaUrl) throw new Error("All fallback APIs failed and yt-dlp is not installed on Render");
        await sock.sendMessage(jid, { video: { url: mediaUrl }, mimetype: "video/mp4", caption: "_*Downloaded via RFK IG*_" }, { quoted: msg });
      }

      if (waitMsg?.key) {
        try { await sock.sendMessage(jid, { delete: waitMsg.key }); } catch {}
      }
    } catch (err) {
      const detail = String(err.message || err).slice(0, 220);
      await sock.sendMessage(jid, {
        text: "❌ *IG FAILED*\n\n" + detail,
        edit: waitMsg.key
      });
    }
  }
};

Cosmo(
  {
    pattern: igCmd.pattern,
    alias: igCmd.alias,
    fromMe: igCmd.fromMe,
    desc: igCmd.desc,
    type: igCmd.type
  },
  igCmd.execute
);

module.exports = [igCmd];
