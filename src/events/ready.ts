import type { BotEvent } from "../types/event";

const event: BotEvent<"ready"> = {
  name: "ready",
  once: true,
  execute(client) {
    console.log(`[봇] ${client.user.tag} 로그인 완료!`);
  },
};

export default event;
