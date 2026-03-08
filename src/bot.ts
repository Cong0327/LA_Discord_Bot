import { Client, GatewayIntentBits, Collection, REST, Routes } from "discord.js";
import { loadCommands } from "./loaders/commandLoader";
import { loadEvents } from "./loaders/eventLoader";
import { initLogger } from "./utils/logger";
import type { SlashCommand } from "./types/command";

import "./types/discord";

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.commands = new Collection<string, SlashCommand>();

// 봇 시작 시 Slash Command를 Discord API에 자동 등록
async function deployCommands(): Promise<void> {
  const token = process.env.DISCORD_TOKEN!;
  const clientId = process.env.CLIENT_ID!;
  const guildId = process.env.GUILD_ID;

  if (!clientId) {
    console.warn("[배포] CLIENT_ID가 없어 커맨드 등록을 건너뜁니다.");
    return;
  }

  const commandData = client.commands.map((cmd) => cmd.data.toJSON());
  const rest = new REST({ version: "10" }).setToken(token);

  if (guildId) {
    await rest.put(Routes.applicationGuildCommands(clientId, guildId), {
      body: commandData,
    });
    console.log(`[배포] 길드(${guildId})에 ${commandData.length}개 커맨드 등록 완료`);
  } else {
    await rest.put(Routes.applicationCommands(clientId), {
      body: commandData,
    });
    console.log(`[배포] 글로벌에 ${commandData.length}개 커맨드 등록 완료`);
  }
}

export async function startBot(): Promise<void> {
  // 로거 초기화 (오래된 로그 정리)
  initLogger();

  // 커맨드 & 이벤트 로드
  await loadCommands(client);
  await loadEvents(client);

  const token = process.env.DISCORD_TOKEN;
  if (!token) {
    throw new Error("DISCORD_TOKEN 환경 변수가 설정되지 않았습니다.");
  }

  // Slash Command를 Discord API에 등록
  await deployCommands();

  // 봇 로그인
  await client.login(token);
}

export { client };
