const { Cosmo } = require("../lib");
const API = process.env.API_URL || "https://api.example.com";
Cosmo({ pattern: "gitclone", fromMe: false, desc: "Download GitHub repo zip" }, async (m, match) => {
  const url = (match || m.quoted?.text || "").trim();
  if (!url.includes("github.com/")) return m.reply("GitHub repo URL നൽകുക");
  const parts = url.replace(/\.git$/, "").split("/").filter(Boolean);
  const idx = parts.indexOf("github.com");
  const user = parts[idx + 1], repo = parts[idx + 2];
  if (!user || !repo) return m.reply("ശരിയായ GitHub repo ലിങ്ക് നൽകുക");
  await m.client.sendMessage(m.jid, { document: { url: `https://api.github.com/repos/${user}/${repo}/zipball` }, fileName: `${repo}.zip`, mimetype: "application/zip" }, { quoted: m.data });
});
