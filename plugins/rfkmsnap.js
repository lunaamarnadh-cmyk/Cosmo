const axios = require("axios");

Cosmo(
    {
        pattern: "msnap",
        fromMe: true,
        desc: "Convert replied text message into WhatsApp sticker",
        type: "converter"
    },
    async (message, match) => {
        const reply = async (txt) => {
            if (typeof message.reply === "function") return await message.reply(txt);
            const sock = message.sock || message.client;
            const jid = message.jid || message.chat || message.key?.remoteJid;
            if (sock && jid) {
                return await sock.sendMessage(jid, { text: txt }, { quoted: message.msg || message });
            }
        };

        try {
            const sock = message.sock || message.client;
            const jid = message.jid || message.chat || message.key?.remoteJid;
            const msg = message.msg || message;

            const rawMsg = msg?.message || message.message || {};
            const unwrapped =
                rawMsg?.ephemeralMessage?.message ||
                rawMsg?.viewOnceMessage?.message ||
                rawMsg;

            const contextInfo =
                unwrapped?.extendedTextMessage?.contextInfo ||
                unwrapped?.imageMessage?.contextInfo ||
                unwrapped?.videoMessage?.contextInfo ||
                message.contextInfo ||
                {};

            const quoted =
                message.reply_message ||
                message.quoted ||
                (contextInfo.quotedMessage ? { message: contextInfo.quotedMessage } : null);

            if (!quoted) {
                return await reply("*Reply to a text message with msnap*");
            }

            const qMsg = quoted.message || quoted;
            const qUnwrapped =
                qMsg?.ephemeralMessage?.message ||
                qMsg?.viewOnceMessage?.message ||
                qMsg;

            const text =
                quoted.text ||
                quoted.caption ||
                qUnwrapped?.conversation ||
                qUnwrapped?.extendedTextMessage?.text ||
                qUnwrapped?.imageMessage?.caption ||
                qUnwrapped?.videoMessage?.caption ||
                (typeof quoted.msg === "string" ? quoted.msg : "") ||
                "";

            if (!String(text).trim()) {
                return await reply("*The replied message has no text.*");
            }

            const user =
                quoted.sender ||
                quoted.participant ||
                contextInfo.participant ||
                quoted.key?.participant ||
                jid;

            const phoneJid =
                (typeof quoted.from === "string" && quoted.from.endsWith("@s.whatsapp.net"))
                    ? quoted.from
                    : (typeof quoted.data?.key?.remoteJid === "string" && quoted.data.key.remoteJid.endsWith("@s.whatsapp.net"))
                        ? quoted.data.key.remoteJid
                        : (typeof jid === "string" && jid.endsWith("@s.whatsapp.net"))
                            ? jid
                            : user;

            const digits = String(phoneJid || "")
                .split("@")[0]
                .split(":")[0]
                .replace(/\D/g, "");

            const maskedNumber = digits.length > 6
                ? `${digits.slice(0, 2)}****${digits.slice(-4)}`
                : "****";

            const getPpUrl = async (targetJid) => {
                if (!targetJid) return "";
                if (typeof message.getPP === "function") {
                    try {
                        const ppRes = await message.getPP(targetJid);
                        if (typeof ppRes === "string") return ppRes;
                        if (ppRes?.url) return ppRes.url;
                    } catch {}
                }
                if (sock && typeof sock.profilePictureUrl === "function") {
                    try {
                        return await sock.profilePictureUrl(targetJid, "image");
                    } catch {}
                }
                return "";
            };

            const getStoreName = async (targetJid) => {
                if (!targetJid) return "";
                if (message.store && typeof message.store.getName === "function") {
                    try {
                        const n = await message.store.getName(targetJid);
                        if (n) return n;
                    } catch {}
                }
                if (sock?.store?.contacts?.[targetJid]) {
                    const c = sock.store.contacts[targetJid];
                    return c.name || c.notify || c.verifiedName || "";
                }
                return quoted.pushName || contextInfo.pushName || "";
            };

            const [pp, lidName, phoneName] = await Promise.all([
                getPpUrl(user),
                getStoreName(user),
                getStoreName(phoneJid)
            ]);

            const validName = (value) => {
                const name = String(value || "").trim();
                if (!name) return false;
                if (name.includes("@")) return false;
                if (["unknown", "undefined", "null"].includes(name.toLowerCase())) return false;
                if (/^\+?[\d\s()-]+$/.test(name)) return false;
                return true;
            };

            const finalName = validName(lidName)
                ? String(lidName).trim()
                : validName(phoneName)
                    ? String(phoneName).trim()
                    : maskedNumber;

            const rawTimestamp =
                quoted.data?.messageTimestamp ||
                quoted.messageTimestamp ||
                msg?.messageTimestamp;

            const timestamp = rawTimestamp?.toNumber
                ? rawTimestamp.toNumber()
                : Number(rawTimestamp) || Math.floor(Date.now() / 1000);

            const time = new Date(timestamp * 1000).toLocaleTimeString(
                "en-US",
                {
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                    timeZone: "Asia/Kolkata"
                }
            );

            let response;
            try {
                response = await axios.get(
                    "https://anonyyy-x.vercel.app/api/wamsg",
                    {
                        params: {
                            name: finalName,
                            message: String(text).trim(),
                            time,
                            pp: pp || ""
                        },
                        responseType: "arraybuffer",
                        timeout: 30000,
                        maxContentLength: 5 * 1024 * 1024
                    }
                );
            } catch (apiErr) {
                return await reply(`*API Error:* ${apiErr.response?.status || apiErr.message}`);
            }

            const contentType = response.headers["content-type"] || "";
            if (!contentType.includes("image/")) {
                return await reply(`*API did not return an image.* (${contentType || "no content-type"})`);
            }

            const buffer = Buffer.from(response.data);
            if (!buffer.length) {
                return await reply("*Image generation failed (empty buffer).*");
            }

            const packname = (match && match.trim()) || "RFK MODS";

            try {
                if (typeof message.send === "function") {
                    return await message.send(buffer, { packname }, "sticker");
                }
                if (sock && jid) {
                    return await sock.sendMessage(
                        jid,
                        { sticker: buffer },
                        { quoted: msg }
                    );
                }
            } catch (sendErr) {
                return await reply(`*Send Sticker Error:* ${sendErr.message}`);
            }
        } catch (error) {
            console.error("[MSNAP]", error);
            return await reply(`*Failed to create message sticker:* ${error.message}`);
        }
    }
);
