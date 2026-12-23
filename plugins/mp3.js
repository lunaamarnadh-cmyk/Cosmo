const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
const { execFile } = require("child_process");
const fs = require("fs");
const path = require("path");

const mp3Cmd = {
    pattern: "mp3",
    alias: ["tomp3", "audio", "vn"],
    fromMe: true,
    type: "converter",
    desc: () => "Convert quoted video to MP3",
    async execute(ctx) {
        const sock = ctx.sock || ctx.conn;
        const msg = ctx.msg || ctx;
        const jid = ctx.jid || msg.key?.remoteJid;
        const reply =
            ctx.reply ||
            ((text) => sock.sendMessage(jid, { text }, { quoted: msg }));

        const quoted =
            msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const targetMsg = quoted || msg.message;

        const m =
            targetMsg?.ephemeralMessage?.message ||
            targetMsg?.viewOnceMessage?.message ||
            targetMsg;

        const videoObj = m?.videoMessage;
        if (!videoObj) {
            return reply("❌ *ഏതെങ്കിലും വീഡിയോയ്ക്ക് റിപ്ലൈ ആയി \`mp3\` എന്ന് അയക്കുക!*");
        }

        const waitMsg = await sock.sendMessage(
            jid,
            { text: "⏳ *Converting video to MP3...*" },
            { quoted: msg }
        );

        const id = Date.now();
        const inputPath = path.join("/tmp", "in_" + id + ".mp4");
        const outputPath = path.join("/tmp", "out_" + id + ".mp3");

        try {
            const stream = await downloadContentFromMessage(videoObj, "video");
            const chunks = [];
            for await (const chunk of stream) {
                chunks.push(chunk);
            }
            fs.writeFileSync(inputPath, Buffer.concat(chunks));

            await new Promise((resolve, reject) => {
                execFile(
                    "ffmpeg",
                    ["-y", "-i", inputPath, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "192k", outputPath],
                    (err) => (err ? reject(err) : resolve())
                );
            });

            const mp3Buffer = fs.readFileSync(outputPath);
            const isVn = (ctx.command || "").toLowerCase() === "vn";

            await sock.sendMessage(
                jid,
                {
                    audio: mp3Buffer,
                    mimetype: "audio/mpeg",
                    ptt: isVn
                },
                { quoted: msg }
            );

            if (waitMsg?.key) {
                await sock.sendMessage(jid, { delete: waitMsg.key });
            }
        } catch (err) {
            console.error("MP3 convert error:", err.message);
            await sock.sendMessage(jid, {
                text: "❌ *Conversion Failed:* " + err.message,
                edit: waitMsg.key
            });
        } finally {
            if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
            if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
        }
    }
};

module.exports = [mp3Cmd];
