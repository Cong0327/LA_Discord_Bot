import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import { searchAuctionItems } from "../services/auctions";
import { getCached, setCache, TTL } from "../services/cache";
import { buildAuctionSearchEmbed, buildErrorEmbed } from "../utils/embedBuilder";
import { logCommandError } from "../utils/logger";
import type { AuctionItem } from "../services/auctions";

export const data = new SlashCommandBuilder()
  .setName("경매장")
  .setDescription("경매장에서 장비/보석/장신구를 검색합니다.")
  .addStringOption((opt) =>
    opt
      .setName("아이템명")
      .setDescription("검색할 아이템 이름 (예: 겁화, 목걸이)")
      .setRequired(true)
  )
  .addNumberOption((opt) =>
    opt
      .setName("카테고리")
      .setDescription("카테고리 선택 (기본: 보석)")
      .addChoices(
        { name: "보석", value: 210000 },
        { name: "목걸이", value: 200010 },
        { name: "귀걸이", value: 200020 },
        { name: "반지", value: 200030 },
        { name: "팔찌", value: 200040 },
        { name: "어빌리티 스톤", value: 30000 },
        { name: "무기", value: 180000 },
        { name: "투구", value: 190010 },
        { name: "상의", value: 190020 },
        { name: "하의", value: 190030 },
        { name: "장갑", value: 190040 },
        { name: "어깨", value: 190050 },
      )
  )
  .addNumberOption((opt) =>
    opt
      .setName("티어")
      .setDescription("아이템 티어 (기본: 4)")
      .addChoices(
        { name: "티어 3", value: 3 },
        { name: "티어 4", value: 4 },
      )
  );

// 아이템명 키워드 → 카테고리 자동 매핑
const CATEGORY_KEYWORDS: { keywords: string[]; code: number }[] = [
  { keywords: ["목걸이"], code: 200010 },
  { keywords: ["귀걸이"], code: 200020 },
  { keywords: ["반지"], code: 200030 },
  { keywords: ["팔찌"], code: 200040 },
  { keywords: ["스톤", "어빌리티"], code: 30000 },
  { keywords: ["무기"], code: 180000 },
  { keywords: ["투구"], code: 190010 },
  { keywords: ["상의"], code: 190020 },
  { keywords: ["하의"], code: 190030 },
  { keywords: ["장갑"], code: 190040 },
  { keywords: ["어깨"], code: 190050 },
];

function detectCategory(itemName: string): number {
  for (const { keywords, code } of CATEGORY_KEYWORDS) {
    if (keywords.some((kw) => itemName.includes(kw))) return code;
  }
  // 기본값: 보석
  return 210000;
}

export async function execute(interaction: ChatInputCommandInteraction) {
  const itemName = interaction.options.getString("아이템명", true);
  const explicitCategory = interaction.options.getNumber("카테고리");
  const categoryCode = explicitCategory ?? detectCategory(itemName);
  const itemTier = interaction.options.getNumber("티어") ?? 4;

  try {
    await interaction.deferReply();
  } catch {
    return;
  }

  const cacheKey = `auction:${categoryCode}:${itemTier}:${itemName}`;
  const cached = getCached<AuctionItem[]>(cacheKey);

  if (cached) {
    const embed = buildAuctionSearchEmbed(itemName, cached);
    embed.setFooter({ text: "📦 캐시된 데이터 (2분)" });
    try { await interaction.editReply({ embeds: [embed] }); } catch { /* 만료 */ }
    return;
  }

  try {
    const result = await searchAuctionItems(
      {
        CategoryCode: categoryCode,
        ItemName: itemName,
        ItemTier: itemTier,
        Sort: "BUY_PRICE",
        SortCondition: "ASC",
        PageNo: 1,
      },
      "경매장"
    );

    const items = result.Items ?? [];
    setCache(cacheKey, items, TTL.MARKET);

    const embed = buildAuctionSearchEmbed(itemName, items);
    await interaction.editReply({ embeds: [embed] });
  } catch (error: any) {
    logCommandError("경매장", error);

    const status = error.response?.status;
    const apiMsg = error.response?.data?.Message;

    const msg =
      status === 429
        ? "API 요청 한도를 초과했습니다.\n잠시 후 다시 시도해주세요."
        : status === 400
          ? "검색 조건이 올바르지 않습니다.\n카테고리를 선택하거나 아이템명을 확인해주세요."
          : `경매장 검색 중 오류가 발생했습니다.\n상태: ${status ?? "알 수 없음"}${apiMsg ? `\n메시지: ${apiMsg}` : ""}`;

    try { await interaction.editReply({ embeds: [buildErrorEmbed(msg)] }); } catch { /* 만료 */ }
  }
}
