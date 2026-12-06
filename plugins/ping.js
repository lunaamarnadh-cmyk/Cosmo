const { System, isPrivate } = require("../lib");

System({
    pattern: "lm",
    fromMe: isPrivate,
    desc: "Live animated ping check",
    type: "main"
}, async (message) => {
    const start = new Date().getTime();
    let msg = await message.send("```☭ Testing Speed... [ ░░░░░░░░░░ ] 0%```");

    const frames = [
        "```☭ Checking Server... [ ███░░░░░░░ ] 30%```",
        "```☭ Calculating Ping.. [ ██████░░░░ ] 65%```",
        "```☭ Almost Ready...... [ █████████░ ] 95%```"
    ];

    for (let frame of frames) {
        await new Promise(resolve => setTimeout(resolve, 400));
        await msg.edit(frame);
    }

    const end = new Date().getTime();
    const speed = end - start;

    await new Promise(resolve => setTimeout(resolve, 300));
    await msg.edit(`*☇ˡᵐᵐᵒᵈᶻ-ᵇᵒᵗ-ᵐᵈ☁ :* ${speed} *ᴍꜱ*`);
});
