const THEMES = [
    "Default-Blue@Minimal",
    "Default-Blue@Tonal@Minimal",
    "Emerald@Minimal",
    "Emerald@Tonal@Minimal",
    "Pink@Minimal",
    "Red@Minimal",
    "Royal-Blue@Minimal",
    "Tyrian-Purple@Minimal",
    "WhatsApp-Green@Minimal"
];

Cosmo(
    {
        pattern: "theme",
        fromMe: true,
        desc: "Set chat theme color or reply to an image to set chat theme image",
        type: "group"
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

            if (!sock || !jid) {
                return await reply("*Socket or chat JID not found.*");
            }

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

            const qMsg = quoted?.message || quoted || {};
            const qUnwrapped =
                qMsg?.ephemeralMessage?.message ||
                qMsg?.viewOnceMessage?.message ||
                qMsg;

            const quotedImage =
                Boolean(quoted?.image) ||
                Boolean(qUnwrapped?.imageMessage) ||
                Boolean(contextInfo?.quotedMessage?.imageMessage);

            const trimmedMatch = (match || "").trim();
            const parsedNum = Number(trimmedMatch);
            const hasValidNum =
                trimmedMatch !== "" &&
                Number.isInteger(parsedNum) &&
                parsedNum >= 1 &&
                parsedNum <= THEMES.length + 1;

            const downloadQuotedImage = async () => {
                if (typeof message.download === "function") {
                    const dl = await message.download(quoted);
                    if (Buffer.isBuffer(dl)) return dl;
                }
                if (quoted && typeof quoted.download === "function") {
                    const dl = await quoted.download();
                    if (Buffer.isBuffer(dl)) return dl;
                }
                if (qUnwrapped?.imageMessage) {
                    const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
                    const stream = await downloadContentFromMessage(qUnwrapped.imageMessage, "image");
                    const chunks = [];
                    for await (const chunk of stream) {
                        chunks.push(chunk);
                    }
                    return Buffer.concat(chunks);
                }
                return null;
            };

            if (quotedImage) {
                const imgBuf = await downloadQuotedImage();
                if (!imgBuf || !imgBuf.length) {
                    return await reply("*Failed to download replied image.*");
                }

                const payload = {
                    chatThemeImage: {
                        data: imgBuf,
                        ...(hasValidNum && parsedNum <= THEMES.length
                            ? { colorSchemeID: THEMES[parsedNum - 1] }
                            : {})
                    }
                };

                if (typeof sock.relayMessage === "function") {
                    await sock.relayMessage(jid, payload, {});
                } else {
                    await sock.sendMessage(jid, payload, { quoted: msg });
                }

                return await reply("*Set the chat theme image.*");
            }

            if (!hasValidNum) {
                const lines = ["🎨 *Available themes:*", ""];
                THEMES.forEach((themeName, index) => {
                    lines.push(`${index + 1}. ${themeName}`);
                });
                lines.push(`${THEMES.length + 1}. Solid Red`);
                lines.push("");
                lines.push("Reply to an image with `theme` to set it as the chat theme.");
                lines.push("Or send `theme <number>` to apply a theme.");
                return await reply(lines.join("\n"));
            }

            const chatThemeSetting = {
                settingTimestampMS: Date.now()
            };

            let label = "";
            if (parsedNum <= THEMES.length) {
                label = THEMES[parsedNum - 1];
                chatThemeSetting.colorSchemeID = label;
            } else {
                label = "Solid Red";
                chatThemeSetting.solidColor = {
                    backgroundLightArgb: 0xffff0000,
                    backgroundDarkArgb: 0xffff0000,
                    isDoodleEnabled: false
                };
            }

            if (typeof sock.relayMessage === "function") {
                await sock.relayMessage(
                    jid,
                    {
                        protocolMessage: {
                            type: 34,
                            chatThemeSetting
                        }
                    },
                    {}
                );
            } else {
                await sock.sendMessage(
                    jid,
                    {
                        protocolMessage: {
                            type: 34,
                            chatThemeSetting
                        }
                    },
                    { quoted: msg }
                );
            }

            return await reply(`*Applied theme:* ${label}`);
        } catch (err) {
            console.error("[THEME]", err);
            return await reply(`*Failed to apply theme:* ${err.message}`);
        }
    }
);
