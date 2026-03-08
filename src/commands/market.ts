import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import { searchMarketItems } from "../services/markets";
import { getCached, setCache, TTL } from "../services/cache";
import { buildMarketSearchEmbed, buildErrorEmbed } from "../utils/embedBuilder";
import { logCommandError } from "../utils/logger";
import type { MarketItem } from "../services/markets";

export const data = new SlashCommandBuilder()
  .setName("거래소")
  .setDescription("거래소에서 소모품/재료를 검색합니다.")
  .addStringOption((opt) =>
    opt
      .setName("아이템명")
      .setDescription("검색할 아이템 이름 (예: 운명의 파괴석, 명예의 돌파석)")
      .setRequired(true)
  )
  .addNumberOption((opt) =>
    opt
      .setName("카테고리")
      .setDescription("카테고리 선택")
      .addChoices(
        { name: "재련 재료", value: 50000 },
        { name: "강화 재료", value: 50010 },
        { name: "전투 용품", value: 60000 },
        { name: "요리", value: 70000 },
        { name: "생활", value: 90000 },
      )
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const itemName = interaction.options.getString("아이템명", true);
  const categoryCode = interaction.options.getNumber("카테고리") ?? 50000;

  try {
    await interaction.deferReply();
  } catch {
    return;
  }

  const cacheKey = `market:${categoryCode}:${itemName}`;
  const cached = getCached<MarketItem[]>(cacheKey);

  if (cached) {
    const embed = buildMarketSearchEmbed(itemName, cached);
    embed.setFooter({ text: "📦 캐시된 데이터 (2분)" });
    try { await interaction.editReply({ embeds: [embed] }); } catch { /* 만료 */ }
    return;
  }

  try {
    const result = await searchMarketItems(
      {
        CategoryCode: categoryCode,
        ItemName: itemName,
        Sort: "CURRENT_MIN_PRICE",
        SortCondition: "ASC",
      },
      "거래소"
    );

    const items = result.Items ?? [];
    setCache(cacheKey, items, TTL.MARKET);

    const embed = buildMarketSearchEmbed(itemName, items);
    await interaction.editReply({ embeds: [embed] });
  } catch (error: any) {
    logCommandError("거래소", error);

    const status = error.response?.status;
    const apiMsg = error.response?.data?.Message;

    const msg =
      status === 429
        ? "API 요청 한도를 초과했습니다.\n잠시 후 다시 시도해주세요."
        : `거래소 검색 중 오류가 발생했습니다.\n상태: ${status ?? "알 수 없음"}${apiMsg ? `\n메시지: ${apiMsg}` : ""}`;

    try { await interaction.editReply({ embeds: [buildErrorEmbed(msg)] }); } catch { /* 만료 */ }
  }
}
