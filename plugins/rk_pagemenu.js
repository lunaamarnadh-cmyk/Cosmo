const { System, commands, isPrivate } = require("../lib/");
const os = require("os");

const lastPageMap = new Map();

function formatUptime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `${h}h ${m}m ${s}s`;
}

function getAllCategories() {
  const catMap = {};
  const list = Array.isArray(commands) ? commands : [];
  for (const cmd of list) {
    if (!cmd || cmd.dontAddCommandList || !cmd.pattern) continue;
    let cleanName = String(cmd.pattern)
      .replace(/^\^/, "")
      .replace(/\?\(\.\*\).*$/, "")
      .replace(/\(\.\*\).*$/, "")
      .replace(/[\^\$\(\)\[\]\?\*\+\\]/g, "")
      .trim()
      .split("|")[0];

    if (!cleanName || cleanName.length > 25) continue;

    const category = (cmd.type || "GENERAL").toUpperCase();
    if (!catMap[category]) catMap[category] = new Set();
    catMap[category].add(cleanName.toUpperCase());
  }

  return Object.keys(catMap)
    .sort()
    .map((cat) => ({
      name: cat,
      cmds: Array.from(catMap[cat]).sort(),
    }));
}

async function renderPageMenu(message, pageNum) {
  const categories = getAllCategories();
  const CATS_PER_PAGE = 3;
  const totalPages = Math.max(1, Math.ceil(categories.length / CATS_PER_PAGE));

  let page = parseInt(pageNum, 10);
  if (isNaN(page) || page < 1) page = totalPages;
  if (page > totalPages) page = 1;

  const chatId = message.jid || message.chat || message.key?.remoteJid;
  if (chatId) lastPageMap.set(chatId, page);

  const startIdx = (page - 1) * CATS_PER_PAGE;
  const pageCats = categories.slice(startIdx, startIdx + CATS_PER_PAGE);

  const usedRam = ((os.totalmem() - os.freemem()) / 1024 / 1024 / 1024).toFixed(2);
  const totalRam = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2);
  const uptime = formatUptime(process.uptime());

  let text = [
    `╭━━━〔 ⚡ *RFK BOT* ⚡ 〕━━━╮`,
    `┃ 👑 *Owner*   : RFK MODS`,
    `┃ 📄 *Page*    : ${page} / ${totalPages}`,
    `┃ ⚙️ *Mode*    : PRIVATE`,
    `┃ ⏱️ *Uptime*  : ${uptime}`,
    `┃ 💾 *RAM*     : ${usedRam}GB / ${totalRam}GB`,
    `╰━━━━━━━━━━━━━━━━━━╯`,
    ``,
  ].join("\n");

  for (const cat of pageCats) {
    text += `╭──〔 📌 *${cat.name}* 〕──╮\n`;
    for (const c of cat.cmds) {
      text += `┃ ▸ ${c}\n`;
    }
    text += `╰──────────────────╯\n\n`;
  }

  const nextPage = page < totalPages ? page + 1 : 1;
  text += [
    `📖 *Change Page:* Type *rfkmenu ${nextPage}* (or *next*)`,
    `📑 *Full List:* Type *rfkmenu all*`,
    `> *Powered by RFK BOT | RFK MODS*`,
  ].join("\n");

  return await message.reply(text);
}

System(
  {
    pattern: "rfkmenu ?(.*)",
    fromMe: isPrivate,
    type: "main",
    desc: "Paginated RFK BOT Menu",
  },
  async (message, match) => {
    const arg = (match || "").trim().toLowerCase();

    if (arg === "all") {
      const categories = getAllCategories();
      let fullText = `╭━━━〔 ⚡ *RFK BOT - FULL MENU* ⚡ 〕━━━╮\n┃ 👑 *Owner* : RFK MODS\n╰━━━━━━━━━━━━━━━━━━━━━╯\n\n`;
      for (const cat of categories) {
        fullText += `╭──〔 📌 *${cat.name}* 〕──╮\n`;
        for (const c of cat.cmds) {
          fullText += `┃ ▸ ${c}\n`;
        }
        fullText += `╰──────────────────╯\n\n`;
      }
      fullText += `> *Powered by RFK BOT | RFK MODS*`;
      return await message.reply(fullText);
    }

    if (arg === "next") {
      const chatId = message.jid || message.chat || message.key?.remoteJid;
      const current = lastPageMap.get(chatId) || 1;
      return await renderPageMenu(message, current + 1);
    }

    const page = arg ? parseInt(arg, 10) : 1;
    await renderPageMenu(message, page);
  }
);

System(
  {
    pattern: "next",
    fromMe: isPrivate,
    type: "main",
    desc: "Go to next menu page",
  },
  async (message) => {
    const chatId = message.jid || message.chat || message.key?.remoteJid;
    const current = lastPageMap.get(chatId) || 1;
    await renderPageMenu(message, current + 1);
  }
);
