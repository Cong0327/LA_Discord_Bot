import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import { searchMarketItems } from "../services/markets";
import { searchAuctionItems } from "../services/auctions";
import { getCached, setCache, TTL } from "../services/cache";
import {
  buildPriceListEmbed,
  buildAuctionPriceListEmbed,
  buildErrorEmbed,
} from "../utils/embedBuilder";
import { logCommandError, logPriceResult } from "../utils/logger";
import type { MarketItem } from "../services/markets";
import type { AuctionItem } from "../services/auctions";

// 보석 관련 키워드 — 경매장 API를 사용해야 하는 아이템
const GEM_KEYWORDS = ["보석", "겁화", "멸화", "작열", "홍염", "청명", "원해"];

function isGemSearch(name: string): boolean {
  return GEM_KEYWORDS.some((kw) => name.includes(kw));
}

export const data = new SlashCommandBuilder()
  .setName("시세")
  .setDescription("특정 아이템의 상세 시세를 조회합니다.")
  .addStringOption((opt) =>
    opt
      .setName("아이템명")
      .setDescription("조회할 아이템 이름 (예: 운명의 파괴석, 겁화의 보석)")
      .setRequired(true)
  )
  .addNumberOption((opt) =>
    opt
      .setName("카테고리")
      .setDescription("카테고리 선택 (거래소 아이템용)")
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

  // 보석이면 경매장 API로 분기
  if (isGemSearch(itemName)) {
    await handleGemPrice(interaction, itemName);
    return;
  }

  await handleMarketPrice(interaction, itemName, categoryCode);
}

// ─── 보석 시세 (경매장 API) ───

async function handleGemPrice(
  interaction: ChatInputCommandInteraction,
  itemName: string
) {
  const cacheKey = `price:gem:${itemName}`;
  const cached = getCached<AuctionItem[]>(cacheKey);

  if (cached) {
    const embed = buildAuctionPriceListEmbed(itemName, cached);
    embed.setFooter({ text: "📦 캐시된 데이터 (2분)" });
    try { await interaction.editReply({ embeds: [embed] }); } catch { /* 만료 */ }
    return;
  }

  try {
    const result = await searchAuctionItems(
      {
        CategoryCode: 210000,
        ItemName: itemName,
        ItemTier: 4,
        Sort: "BUY_PRICE",
        SortCondition: "DESC",
        PageNo: 1,
      },
      "시세"
    );

    logPriceResult(`${itemName}(보석검색)`, {
      totalCount: result.TotalCount ?? 0,
      firstItem: result.Items?.[0] ?? null,
    });

    const items = result.Items ?? [];
    if (items.length === 0) {
      try {
        await interaction.editReply({
          embeds: [buildErrorEmbed(`**${itemName}** 보석을 찾을 수 없습니다.`)],
        });
      } catch { /* 만료 */ }
      return;
    }

    const top3 = items.slice(0, 3);
    setCache(cacheKey, top3, TTL.MARKET);

    const embed = buildAuctionPriceListEmbed(itemName, top3);
    await interaction.editReply({ embeds: [embed] });
  } catch (error: any) {
    logCommandError("시세(보석)", error);
    const status = error.response?.status;
    const apiMsg = error.response?.data?.Message;
    const msg =
      status === 429
        ? "API 요청 한도를 초과했습니다.\n잠시 후 다시 시도해주세요."
        : `시세 조회 중 오류가 발생했습니다.\n상태: ${status ?? "알 수 없음"}${apiMsg ? `\n메시지: ${apiMsg}` : ""}`;
    try { await interaction.editReply({ embeds: [buildErrorEmbed(msg)] }); } catch { /* 만료 */ }
  }
}

// ─── 거래소 시세 (Market API) ───

async function handleMarketPrice(
  interaction: ChatInputCommandInteraction,
  itemName: string,
  categoryCode: number
) {
  const cacheKey = `price:${categoryCode}:${itemName}`;
  const cached = getCached<MarketItem[]>(cacheKey);

  if (cached) {
    const embed = buildPriceListEmbed(itemName, cached);
    embed.setFooter({ text: "📦 캐시된 데이터 (2분)" });
    try { await interaction.editReply({ embeds: [embed] }); } catch { /* 만료 */ }
    return;
  }

  try {
    const searchResult = await searchMarketItems(
      {
        CategoryCode: categoryCode,
        ItemName: itemName,
        Sort: "CURRENT_MIN_PRICE",
        SortCondition: "DESC",
      },
      "시세"
    );

    logPriceResult(`${itemName}(검색)`, {
      totalCount: searchResult.TotalCount,
      firstItem: searchResult.Items?.[0] ?? null,
    });

    const items = searchResult.Items ?? [];
    if (items.length === 0) {
      try {
        await interaction.editReply({
          embeds: [buildErrorEmbed(`**${itemName}** 아이템을 찾을 수 없습니다.\n다른 카테고리를 선택해보세요.`)],
        });
      } catch { /* 만료 */ }
      return;
    }

    const top3 = items.slice(0, 3);
    setCache(cacheKey, top3, TTL.MARKET);

    const embed = buildPriceListEmbed(itemName, top3);
    await interaction.editReply({ embeds: [embed] });
  } catch (error: any) {
    logCommandError("시세", error);
    const status = error.response?.status;
    const apiMsg = error.response?.data?.Message;
    const msg =
      status === 429
        ? "API 요청 한도를 초과했습니다.\n잠시 후 다시 시도해주세요."
        : `시세 조회 중 오류가 발생했습니다.\n상태: ${status ?? "알 수 없음"}${apiMsg ? `\n메시지: ${apiMsg}` : ""}`;
    try { await interaction.editReply({ embeds: [buildErrorEmbed(msg)] }); } catch { /* 만료 */ }
  }
}
