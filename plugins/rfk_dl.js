const { Cosmo } = require("../lib");

const API = (process.env.API_URL || process.env.API || "").replace(/\/+$/, "");
const API_KEY = process.env.API_KEY || "";

const extractUrl = (text = "") => {
  const m = String(text).match(/https?:\/\/[^\s<>"]+\b/i);
  return m ? m[0].replace(/[),.;]+$/, "") : "";
};

const fetchJson = async (endpoint) => {
  const sep = endpoint.includes("?") ? "&" : "?";
  const url = API_KEY ? `${endpoint}${sep}apikey=${encodeURIComponent(API_KEY)}` : endpoint;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

const sendMedia = async (m, url, caption = "") => {
  const lower = url.toLowerCase();
  const opts = { quoted: m.data };
  if (/\.(jpg|jpeg|png|webp)(\?|$)/i.test(lower)) {
    return m.client.sendMessage(m.jid, { image: { url }, caption }, opts);
  }
  if (/\.(mp3|m4a|ogg|opus|mpeg)(\?|$)/i.test(lower)) {
    return m.client.sendMessage(m.jid, { audio: { url }, mimetype: "audio/mpeg", ptt: false }, opts);
  }
  return m.client.sendMessage(m.jid, { video: { url }, caption }, opts);
};

Cosmo({ pattern: "gitclone", fromMe: false, desc: "Download GitHub repo zip" }, async (m, match) => {
  const url = extractUrl(match || m.quoted?.text || "");
  if (!url.includes("github.com/")) return m.reply("GitHub repo URL നൽകുക");
  const parts = url.replace(/\.git$/, "").split("/").filter(Boolean);
  const idx = parts.indexOf("github.com");
  const user = parts[idx + 1], repo = parts[idx + 2];
  if (!user || !repo) return m.reply("ശരിയായ GitHub repo ലിങ്ക് നൽകുക");
  await m.client.sendMessage(m.jid, {
    document: { url: `https://api.github.com/repos/${user}/${repo}/zipball` },
    fileName: `${repo}.zip`,
    mimetype: "application/zip"
  }, { quoted: m.data });
});

const apiMap = [
  { pat: "insta|ig", path: "/api/downloader/igdl", check: "instagram.com" },
  { pat: "fb|facebook", path: "/api/downloader/fbdl", check: "facebook.com" },
  { pat: "pinterest|pin", path: "/api/downloader/pin", check: "pin" },
  { pat: "terabox|tbox", path: "/api/downloader/terabox", check: "tera" },
  { pat: "tiktok|tt", path: "/api/downloader/tiktok", check: "tiktok" },
  { pat: "twitter|twdl", path: "/api/downloader/twitter", check: "x.com" },
  { pat: "snap", path: "/api/downloader/snapchat", check: "snapchat.com" }
];

for (const item of apiMap) {
  Cosmo({ pattern: item.pat, fromMe: false, desc: `Download from ${item.check}` }, async (m, match) => {
    const url = extractUrl(match || m.quoted?.text || "");
    if (!url) return m.reply("ശരിയായ ലിങ്ക് നൽകുക");
    if (!API) return m.reply("Render Env-ൽ API_URL സെറ്റ് ചെയ്തിട്ടില്ല");
    try {
      const data = await fetchJson(`${API}${item.path}?url=${encodeURIComponent(url)}`);
      const list = Array.isArray(data?.data) ? data.data : (Array.isArray(data?.result) ? data.result : []);
      if (list.length) {
        for (const entry of list.slice(0, 5)) {
          const mediaUrl = entry?.url || entry?.hd || entry?.sd || entry;
          if (typeof mediaUrl === "string" && mediaUrl.startsWith("http")) {
            await sendMedia(m, mediaUrl, data?.title || entry?.title || "");
          }
        }
        return;
      }
      const single = data?.data?.url || data?.data?.high || data?.result?.url || data?.result?.hd || data?.result?.sd;
      if (single) return sendMedia(m, single, data?.data?.title || data?.result?.title || "");
      return m.reply("മീഡിയ ലിങ്ക് കണ്ടെത്താൻ കഴിഞ്ഞില്ല");
    } catch (e) {
      return m.reply(`ഡൗൺലോഡ് പരാജയപ്പെട്ടു: ${e?.message || e}`);
    }
  });
}

Cosmo({ pattern: "sendurl", fromMe: false, desc: "Send media from direct URL" }, async (m, match) => {
  const url = extractUrl(match || m.quoted?.text || "");
  if (!url) return m.reply("URL നൽകുക");
  try {
    await sendMedia(m, url, "Done ✨");
  } catch (e) {
    return m.reply(`അയക്കാൻ കഴിഞ്ഞില്ല: ${e?.message || e}`);
  }
});
