import { Client } from "discord.js";
import fs from "fs";
import path from "path";
import type { SlashCommand } from "../types/command";

// commands 폴더의 모든 커맨드 파일을 자동으로 읽어 Client에 등록
export async function loadCommands(client: Client): Promise<void> {
  const commandsPath = path.join(__dirname, "..", "commands");
  if (!fs.existsSync(commandsPath)) return;

  const commandFiles = fs
    .readdirSync(commandsPath)
    .filter((file) => (file.endsWith(".ts") || file.endsWith(".js")) && !file.endsWith(".d.ts"));

  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const commandModule = require(filePath);

    const command: SlashCommand = {
      data: commandModule.data,
      execute: commandModule.execute,
      autocomplete: commandModule.autocomplete,
    };

    if (!command.data || !command.execute) {
      console.warn(`[경고] ${file}에 data 또는 execute가 없습니다. 건너뜁니다.`);
      continue;
    }

    client.commands.set(command.data.name, command);
    console.log(`[커맨드] ${command.data.name} 로드 완료`);
  }
}
