/**
 * Slash Command를 Discord API에 등록하는 스크립트
 * 실행: npm run deploy
 *
 * - GUILD_ID가 있으면 길드 커맨드로 등록 (즉시 반영)
 * - GUILD_ID가 없으면 글로벌 커맨드로 등록 (반영까지 최대 1시간)
 */
import dotenv from "dotenv";
dotenv.config();

import { REST, Routes } from "discord.js";
import fs from "fs";
import path from "path";

async function deployCommands(): Promise<void> {
  const token = process.env.DISCORD_TOKEN;
  const clientId = process.env.CLIENT_ID;
  const guildId = process.env.GUILD_ID;

  if (!token || !clientId) {
    throw new Error("DISCORD_TOKEN과 CLIENT_ID 환경 변수가 필요합니다.");
  }

  // commands 폴더에서 모든 커맨드 수집
  const commands: object[] = [];
  const commandsPath = path.join(__dirname, "..", "src", "commands");
  const commandFiles = fs
    .readdirSync(commandsPath)
    .filter((file) => file.endsWith(".ts") || file.endsWith(".js"));

  for (const file of commandFiles) {
    const commandModule = require(path.join(commandsPath, file));
    commands.push(commandModule.data.toJSON());
  }

  const rest = new REST({ version: "10" }).setToken(token);

  console.log(`[배포] ${commands.length}개의 커맨드를 등록합니다...`);

  if (guildId) {
    // 길드 커맨드 — 즉시 반영, 개발 중 사용
    await rest.put(Routes.applicationGuildCommands(clientId, guildId), {
      body: commands,
    });
    console.log(`[배포] 길드(${guildId})에 커맨드 등록 완료`);
  } else {
    // 글로벌 커맨드 — 반영까지 최대 1시간
    await rest.put(Routes.applicationCommands(clientId), {
      body: commands,
    });
    console.log(`[배포] 글로벌 커맨드 등록 완료`);
  }
}

deployCommands().catch(console.error);
