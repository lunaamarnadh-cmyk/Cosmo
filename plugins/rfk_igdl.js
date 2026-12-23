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

const igCmd = {
  pattern: "ig",
  alias: ["igdl", "reel", "insta"],
  fromMe: true,
  type: "downloader",
  desc: () => "Download Instagram reel/video via yt-dlp",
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
      await runYtDlp(["--no-warnings", "-f", "mp4/best", "-o", outTemplate, cleanUrl]);
      const files = fs.readdirSync("/tmp").filter((f) => f.startsWith("ig_" + id + "."));
      if (!files.length) throw new Error("No downloaded file found");

      const filePath = path.join("/tmp", files[0]);
      const buf = fs.readFileSync(filePath);
      const isAudio = /\.(mp3|m4a|opus|ogg)$/i.test(files[0]);

      await sock.sendMessage(
        jid,
        isAudio
          ? { audio: buf, mimetype: "audio/mpeg", caption: "_*Downloaded via RFK IG*_" }
          : { video: buf, mimetype: "video/mp4", caption: "_*Downloaded via RFK IG*_" },
        { quoted: msg }
      );

      for (const f of files) {
        try { fs.unlinkSync(path.join("/tmp", f)); } catch {}
      }
      if (waitMsg?.key) {
        try { await sock.sendMessage(jid, { delete: waitMsg.key }); } catch {}
      }
    } catch (err) {
      const detail = String(err.message || err).slice(0, 220);
      await sock.sendMessage(jid, {
        text: "❌ *IG FAILED*\n\n" + detail + "\n\nRender-ൽ `yt-dlp` ഇൻസ്റ്റാൾ ചെയ്തിട്ടുണ്ടോ എന്ന് പരിശോധിക്കുക.",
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
