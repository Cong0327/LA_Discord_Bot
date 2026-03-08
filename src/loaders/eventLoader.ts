import { Client } from "discord.js";
import fs from "fs";
import path from "path";
import type { BotEvent } from "../types/event";

// events 폴더의 모든 이벤트 파일을 자동으로 읽어 Client에 등록
export async function loadEvents(client: Client): Promise<void> {
  const eventsPath = path.join(__dirname, "..", "events");
  if (!fs.existsSync(eventsPath)) return;

  const eventFiles = fs
    .readdirSync(eventsPath)
    .filter((file) => (file.endsWith(".ts") || file.endsWith(".js")) && !file.endsWith(".d.ts"));

  for (const file of eventFiles) {
    const filePath = path.join(eventsPath, file);
    const event: BotEvent = require(filePath).default ?? require(filePath);

    if (!event.name || !event.execute) {
      console.warn(`[경고] ${file}에 name 또는 execute가 없습니다. 건너뜁니다.`);
      continue;
    }

    // once: true면 한 번만 실행, 아니면 매번 실행
    if (event.once) {
      client.once(event.name, (...args) => event.execute(...args));
    } else {
      client.on(event.name, (...args) => event.execute(...args));
    }

    console.log(`[이벤트] ${event.name} 로드 완료`);
  }
}
