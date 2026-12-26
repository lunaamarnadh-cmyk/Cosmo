const axios = require("axios");
const { Cosmo } = require("../lib");

const API_BASE = (process.env.KIRAXMD_API || "https://kiraxmd-api.onrender.com").replace(/\/+$/, "");

const pickUrl = (data) => {
  const res = data?.result;
  if (typeof res === "string" && /^https?:\/\//i.test(res)) return res;
  if (Array.isArray(res)) {
    const first = res.find((x) => typeof x === "string" || x?.url || x?.download || x?.audio_url);
    if (typeof first === "string") return first;
    return first?.url || first?.download || first?.audio_url || null;
  }
  return res?.download || res?.audio_url || res?.stream_url || res?.url || data?.url || null;
};

Cosmo({ pattern: "yts|ytsearch", fromMe: false, desc: "Search YouTube via API" }, async (m, match) => {
  const q = (match || "").trim();
  if (!q) return m.reply("സെർച്ച് ചെയ്യേണ്ട പേര് നൽകുക (Ex: yts malayalam song)");
  try {
    const { data } = await axios.get(`${API_BASE}/api/yts?q=${encodeURIComponent(q)}`, { timeout: 30000 });
    const list = Array.isArray(data?.result) ? data.result.slice(0, 5) : [];
    if (!list.length) return m.reply("ഫലങ്ങൾ ഒന്നും കിട്ടിയില്ല.");
    const lines = list.map((v, i) => `${i + 1}. *${v.title || "Video"}*\n${v.url || ""}`);
    return m.reply(lines.join("\n\n"));
  } catch (e) {
    return m.reply(`Search error: ${e?.message || e}`);
  }
});

Cosmo({ pattern: "play|yta", fromMe: false, desc: "Download YouTube audio via API" }, async (m, match) => {
  const q = (match || "").trim();
  if (!q) return m.reply("പാട്ടിന്റെ പേരോ YouTube ലിങ്കോ നൽകുക.");
  try {
    let url = /^https?:\/\//i.test(q) ? q : null;
    let title = q;
    if (!url) {
      const s = await axios.get(`${API_BASE}/api/yts?q=${encodeURIComponent(q)}`, { timeout: 30000 });
      const first = Array.isArray(s.data?.result) ? s.data.result[0] : null;
      url = first?.url;
      title = first?.title || q;
    }
    if (!url) return m.reply("വീഡിയോ കണ്ടെത്താൻ കഴിഞ്ഞില്ല.");
    const { data } = await axios.get(`${API_BASE}/api/yta?url=${encodeURIComponent(url)}`, { timeout: 45000 });
    const dl = pickUrl(data);
    if (!dl) return m.reply("ഓഡിയോ ലിങ്ക് കിട്ടിയില്ല.");
    await m.client.sendMessage(m.jid, { audio: { url: dl }, mimetype: "audio/mpeg", ptt: false }, { quoted: m.data });
  } catch (e) {
    return m.reply(`Audio error: ${e?.message || e}`);
  }
});

Cosmo({ pattern: "ytv", fromMe: false, desc: "Download YouTube video via API" }, async (m, match) => {
  const q = (match || "").trim();
  if (!q) return m.reply("YouTube ലിങ്ക് നൽകുക.");
  try {
    const { data } = await axios.get(`${API_BASE}/api/ytv?url=${encodeURIComponent(q)}&quality=720`, { timeout: 60000 });
    const dl = pickUrl(data);
    if (!dl) return m.reply("വീഡിയോ ലിങ്ക് കിട്ടിയില്ല.");
    await m.client.sendMessage(m.jid, { video: { url: dl }, mimetype: "video/mp4", caption: data?.title || "YouTube Video" }, { quoted: m.data });
  } catch (e) {
    return m.reply(`Video error: ${e?.message || e}`);
  }
});
