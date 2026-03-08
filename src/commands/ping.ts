import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";

// Slash Command 정의
export const data = new SlashCommandBuilder()
  .setName("ping")
  .setDescription("봇의 응답 속도를 확인합니다.");

// 명령어 실행 함수
export async function execute(interaction: ChatInputCommandInteraction) {
  const sent = await interaction.reply({
    content: "🏓 핑 측정 중...",
    fetchReply: true,
  });

  const latency = sent.createdTimestamp - interaction.createdTimestamp;
  const apiLatency = Math.round(interaction.client.ws.ping);

  await interaction.editReply(
    `🏓 Pong!\n` +
      `응답 지연: **${latency}ms**\n` +
      `API 지연: **${apiLatency}ms**`
  );
}
