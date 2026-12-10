const { System, isPrivate, toAudio } = require("../lib/");

System({
    pattern: "vvn",
    alias: ["videovn", "vptt"],
    fromMe: isPrivate,
    desc: "Convert replied video into voice message",
    type: "converter",
}, async (message) => {
    if (!message.quoted || (!message.reply_message?.video && !message.reply_message?.audio)) {
        return await message.reply("_Reply to a video/audio_");
    }
    let media = await toAudio(await message.reply_message.download(), "opus");
    return await message.send(media, { mimetype: 'audio/mpeg', ptt: true, quoted: message.data }, "audio");
});
