const fs = require("fs");
const path = require("path");

const CONFIG_PATH = path.join(__dirname, "..", "rfk_mention_config.json");
const COOLDOWN_MAP = new Map();

const DEFAULT_CFG = {
    enabled: true,
    debug: false,
    cooldown: 0,
    sudo: [],
    thumb: "big",
    wave: [10, 30, 60, 90, 100, 90, 60, 30],
    mentionUrl: [],
    card: {
        title: "Cosmo-Xd",
        body: "Shuhaiiiiiiiib",
        song: "https://cosmo-shuhaiiiiib.onrender.com/f/jhxHNiQO.mp3",
        image: "https://cosmo-shuhaiiiiib.onrender.com/f/tut26cQ3.jpg",
        url: "https://github.com/shuhbap/Cosmo"
    }
};

function loadCfg() {
    try {
        if (fs.existsSync(CONFIG_PATH)) {
            const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
            return {
                ...DEFAULT_CFG,
                ...parsed,
                card: { ...DEFAULT_CFG.card, ...(parsed.card || {}) }
            };
        }
    } catch (err) {
        console.error("[MENTION LOAD]", err);
    }
    return JSON.parse(JSON.stringify(DEFAULT_CFG));
}

function saveCfg(cfg) {
    try {
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
        return true;
    } catch (err) {
        console.error("[MENTION SAVE]", err);
        return false;
    }
}

function digitsOnly(val) {
    return String(val || "").split(":")[0].split("@")[0].replace(/\D/g, "");
}

function getBotIds(sock) {
    const ids = [];
    const rawIds = [sock?.user?.id, sock?.user?.lid];
    for (const r of rawIds) {
        const d = digitsOnly(r);
        if (d && !ids.includes(d)) ids.push(d);
    }
    if (!ids.length) ids.push("917448520075", "200146147123280");
    return ids;
}

function getMentionedJids(message) {
    const m = message?.msg || message?.message || message || {};
    const ctx =
        m?.message?.extendedTextMessage?.contextInfo ||
        m?.extendedTextMessage?.contextInfo ||
        m?.message?.imageMessage?.contextInfo ||
        m?.imageMessage?.contextInfo ||
        m?.message?.videoMessage?.contextInfo ||
        m?.videoMessage?.contextInfo ||
        m?.message?.audioMessage?.contextInfo ||
        m?.audioMessage?.contextInfo ||
        {};
    const list =
        ctx?.mentionedJid ||
        message?.mention ||
        message?.mentionedJid ||
        [];
    return Array.isArray(list) ? list : [];
}

async function sendText(message, text, mentions = []) {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (sock && jid) {
        return await sock.sendMessage(
            jid,
            { text, ...(mentions.length ? { mentions } : {}) },
            { quoted: message.msg || message }
        );
    }
    if (typeof message.reply === "function") {
        return await message.reply(text);
    }
}

async function deliverMention(message, cfg) {
    const sock = message.sock || message.client;
    const jid = message.jid || message.chat || message.key?.remoteJid;
    if (!sock || !jid) return;

    const c = cfg.card || DEFAULT_CFG.card;
    const isBig = String(cfg.thumb || "big").toLowerCase() === "big";

    if (c.title || c.body || c.url || c.image) {
        await sock.sendMessage(
            jid,
            {
                text: `*${c.title || "Cosmo-Xd"}*\n${c.body || ""}${c.url ? `\n${c.url}` : ""}`.trim(),
                contextInfo: {
                    externalAdReply: {
                        title: c.title || "Cosmo-Xd",
                        body: c.body || "",
                        mediaType: 1,
                        renderLargerThumbnail: isBig,
                        showAdAttribution: false,
                        sourceUrl: c.url || "",
                        ...(c.image ? { thumbnailUrl: c.image } : {})
                    }
                }
            },
            { quoted: message.msg || message }
        );
    }

    if (c.song) {
        await sock.sendMessage(
            jid,
            {
                audio: { url: c.song },
                mimetype: "audio/mpeg",
                ptt: true,
                ...(Array.isArray(cfg.wave) && cfg.wave.length ? { waveform: cfg.wave } : {})
            },
            { quoted: message.msg || message }
        );
    }

    if (Array.isArray(cfg.mentionUrl) && cfg.mentionUrl.length) {
        for (const mediaUrl of cfg.mentionUrl) {
            const lower = String(mediaUrl).toLowerCase();
            if (lower.endsWith(".mp4") || lower.includes("video")) {
                await sock.sendMessage(jid, { video: { url: mediaUrl } }, { quoted: message.msg || message });
            } else if (lower.match(/\.(jpg|jpeg|png|webp)(\?|$)/)) {
                await sock.sendMessage(jid, { image: { url: mediaUrl } }, { quoted: message.msg || message });
            } else if (lower.match(/\.(mp3|ogg|m4a|wav)(\?|$)/)) {
                await sock.sendMessage(jid, { audio: { url: mediaUrl }, mimetype: "audio/mpeg" }, { quoted: message.msg || message });
            }
        }
    }
}

function formatMenu(message, cfg) {
    const sock = message.sock || message.client;
    const ids = getBotIds(sock).join(", ");
    const c = cfg.card || DEFAULT_CFG.card;
    const waveStr = Array.isArray(cfg.wave) ? cfg.wave.join(",") : "";
    const urlsStr = Array.isArray(cfg.mentionUrl) && cfg.mentionUrl.length ? cfg.mentionUrl.join(" ") : "_off_";

    return [
        "*Mention reply*",
        `Status: ${cfg.enabled ? "ON" : "OFF"} | Debug: ${cfg.debug ? "ON" : "OFF"} | Cooldown: ${cfg.cooldown || 0}s`,
        `Bot ids: ${ids}`,
        "",
        "*MENTION* (card + voice note)",
        `Title: ${c.title || ""}`,
        `Body: ${c.body || ""}`,
        `Song: ${c.song || ""}`,
        `Image: ${c.image || ""}`,
        `Url: ${c.url || ""}`,
        "",
        "*THUMB* (card image size)",
        `${cfg.thumb || "big"}`,
        "",
        "*WAVE* (voice graph)",
        `${waveStr}`,
        "",
        "*MENTION_URL* (song/image/video)",
        `${urlsStr}`,
        "",
        "_.mention MENTION=title,body,song,image,url_",
        "_.mention MENTION_URL=url1 url2_",
        "_.mention THUMB=big | small_",
        "_.mention WAVE=99,0,99,0,99,99,0,99,0,99_",
        "_.mention on | off | test | reset | cooldown 10 | sudo | debug on/off_"
    ].join("\n");
}

Cosmo(
    {
        pattern: "mention",
        fromMe: true,
        desc: "Configure mention card, voice note, and auto-reply",
        type: "manage"
    },
    async (message, match) => {
        try {
            const cfg = loadCfg();
            const rawArg = String(match || "").trim();
            const lowerArg = rawArg.toLowerCase();

            if (!rawArg) {
                return await sendText(message, formatMenu(message, cfg));
            }

            if (lowerArg === "on") {
                cfg.enabled = true;
                saveCfg(cfg);
                return await sendText(message, "*Mention reply* enabled (ON).");
            }

            if (lowerArg === "off") {
                cfg.enabled = false;
                saveCfg(cfg);
                return await sendText(message, "*Mention reply* disabled (OFF).");
            }

            if (lowerArg === "reset") {
                const fresh = JSON.parse(JSON.stringify(DEFAULT_CFG));
                saveCfg(fresh);
                return await sendText(message, "*Mention reply* settings reset to default.");
            }

            if (lowerArg === "test") {
                await deliverMention(message, cfg);
                return;
            }

            if (lowerArg.startsWith("cooldown")) {
                const sec = parseInt(rawArg.replace(/^cooldown\s*/i, "").trim(), 10);
                if (Number.isNaN(sec) || sec < 0) {
                    return await sendText(message, "Usage: *mention cooldown 10*");
                }
                cfg.cooldown = sec;
                saveCfg(cfg);
                return await sendText(message, `Cooldown set to *${sec}s*.`);
            }

            if (lowerArg.startsWith("debug")) {
                const mode = rawArg.replace(/^debug\s*/i, "").trim().toLowerCase();
                if (mode !== "on" && mode !== "off") {
                    return await sendText(message, "Usage: *mention debug on/off*");
                }
                cfg.debug = mode === "on";
                saveCfg(cfg);
                return await sendText(message, `Debug set to *${mode.toUpperCase()}*.`);
            }

            if (lowerArg.startsWith("sudo")) {
                const target = digitsOnly(rawArg.replace(/^sudo\s*/i, "").trim());
                if (!target) {
                    return await sendText(message, `Sudo list: ${cfg.sudo.length ? cfg.sudo.join(", ") : "none"}`);
                }
                if (!cfg.sudo.includes(target)) cfg.sudo.push(target);
                saveCfg(cfg);
                return await sendText(message, `Added *${target}* to mention sudo.`);
            }

            if (/^mention=/i.test(rawArg)) {
                const payload = rawArg.replace(/^mention=/i, "");
                const parts = payload.split(",").map((s) => s.trim());
                cfg.card = {
                    title: parts[0] || "",
                    body: parts[1] || "",
                    song: parts[2] || "",
                    image: parts[3] || "",
                    url: parts[4] || ""
                };
                saveCfg(cfg);
                return await sendText(message, "*MENTION* card + song updated.");
            }

            if (/^mention_url=/i.test(rawArg)) {
                const val = rawArg.replace(/^mention_url=/i, "").trim();
                if (!val || val.toLowerCase() === "off") {
                    cfg.mentionUrl = [];
                } else {
                    cfg.mentionUrl = val.split(/\s+/).filter(Boolean);
                }
                saveCfg(cfg);
                return await sendText(message, "*MENTION_URL* updated.");
            }

            if (/^thumb=/i.test(rawArg)) {
                const val = rawArg.replace(/^thumb=/i, "").trim().toLowerCase();
                if (val !== "big" && val !== "small") {
                    return await sendText(message, "Usage: *mention THUMB=big | small*");
                }
                cfg.thumb = val;
                saveCfg(cfg);
                return await sendText(message, `*THUMB* set to *${val}*.`);
            }

            if (/^wave=/i.test(rawArg)) {
                const nums = rawArg
                    .replace(/^wave=/i, "")
                    .split(",")
                    .map((n) => Number(n.trim()))
                    .filter((n) => !Number.isNaN(n));
                if (!nums.length) {
                    return await sendText(message, "Usage: *mention WAVE=99,0,99,0,99,99,0,99,0,99*");
                }
                cfg.wave = nums;
                saveCfg(cfg);
                return await sendText(message, `*WAVE* updated (${nums.length} points).`);
            }

            return await sendText(message, formatMenu(message, cfg));
        } catch (err) {
            console.error("[RFKMENTION CMD]", err);
            return await sendText(message, `*Error:* ${err.message}`);
        }
    }
);

Cosmo(
    {
        on: "text",
        fromMe: false,
        dontAddCommandList: true
    },
    async (message) => {
        try {
            const cfg = loadCfg();
            if (!cfg.enabled) return;

            const sock = message.sock || message.client;
            const mentioned = getMentionedJids(message);
            if (!mentioned.length) return;

            const botIds = getBotIds(sock);
            const targets = [...botIds, ...(cfg.sudo || []).map(digitsOnly).filter(Boolean)];
            const isMatched = mentioned.some((j) => {
                const d = digitsOnly(j);
                return d && targets.includes(d);
            });

            if (!isMatched) return;

            const jid = message.jid || message.chat || message.key?.remoteJid || "";
            const cdSec = Number(cfg.cooldown || 0);
            if (cdSec > 0 && jid) {
                const lastTs = COOLDOWN_MAP.get(jid) || 0;
                const now = Date.now();
                if (now - lastTs < cdSec * 1000) return;
                COOLDOWN_MAP.set(jid, now);
            }

            if (cfg.debug) {
                await sendText(message, `[DEBUG] Mention triggered in ${jid} by ${digitsOnly(message.sender || message.participant || "")}`);
            }

            await deliverMention(message, cfg);
        } catch (err) {
            console.error("[RFKMENTION AUTO]", err);
        }
    }
);
