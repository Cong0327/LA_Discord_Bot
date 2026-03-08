import { logApiRequest } from "../utils/logger";
import type { BotEvent } from "../types/event";

const event: BotEvent<"interactionCreate"> = {
  name: "interactionCreate",
  async execute(interaction) {
    // autocomplete 처리
    if (interaction.isAutocomplete()) {
      const command = interaction.client.commands.get(interaction.commandName);
      if (!command?.autocomplete) return;

      try {
        await command.autocomplete(interaction);
      } catch {
        // autocomplete 만료 시 무시 — 프로세스 크래시 방지
      }
      return;
    }

    // 슬래시 커맨드 처리
    if (!interaction.isChatInputCommand()) return;

    const command = interaction.client.commands.get(interaction.commandName);
    if (!command) return;

    const options = interaction.options.data
      .map((opt) => `${opt.name}=${opt.value}`)
      .join(", ");

    logApiRequest(
      interaction.user.id,
      interaction.user.tag,
      interaction.commandName,
      `/${interaction.commandName}`,
      options || undefined
    );

    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(`[에러] ${interaction.commandName} 실행 중 오류:`, error);

      try {
        const reply = { content: "명령어 실행 중 오류가 발생했습니다.", ephemeral: true };

        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(reply);
        } else {
          await interaction.reply(reply);
        }
      } catch {
        // interaction 만료 시 무시 — 프로세스 크래시 방지
      }
    }
  },
};

export default event;
