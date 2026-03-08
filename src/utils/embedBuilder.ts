import { EmbedBuilder } from "discord.js";
import type { ArmoryProfile, ArmoryEquipment, ArmoryGem, ArmoryCard } from "../services/armories";
import type { AuctionItem } from "../services/auctions";
import type { MarketItem } from "../services/markets";

const GOLD_COLOR = 0xf1c40f;
const ERROR_COLOR = 0xe74c3c;

// Embed field value는 빈 문자열이면 에러 — 안전하게 처리
function safe(value: string | null | undefined): string {
  return value && value.trim().length > 0 ? value : "─";
}

// ─── 장비 품질 파싱 ───

export interface ParsedEquipment {
  type: string;
  name: string;
  grade: string;
  itemLevel: string;
  quality: number;
}

export function parseEquipmentTooltip(equipment: ArmoryEquipment): ParsedEquipment {
  let itemLevel = "─";
  let quality = -1;

  try {
    const tooltip = JSON.parse(equipment.Tooltip);
    for (const key of Object.keys(tooltip)) {
      const val = tooltip[key];
      if (val?.type === "ItemTitle" && val?.value) {
        if (val.value.leftStr2) {
          const match = val.value.leftStr2.match(/Lv\.(\d+)/);
          if (match) itemLevel = match[1];
        }
        if (typeof val.value.qualityValue === "number") {
          quality = val.value.qualityValue;
        }
      }
    }
  } catch {
    // tooltip JSON 파싱 실패 시 기본값 유지
  }

  return {
    type: equipment.Type ?? "알 수 없음",
    name: equipment.Name ?? "알 수 없음",
    grade: equipment.Grade ?? "─",
    itemLevel,
    quality,
  };
}

function qualityBar(quality: number): string {
  if (quality < 0) return "─";
  if (quality === 100) return "🟡 100";
  if (quality >= 90) return `🟠 ${quality}`;
  if (quality >= 70) return `🟣 ${quality}`;
  if (quality >= 30) return `🔵 ${quality}`;
  return `⚪ ${quality}`;
}

// ─── 보석 분석 ───

export interface GemAnalysis {
  totalCount: number;
  levelDist: Map<number, number>;
  avgLevel: number;
  skillGems: { name: string; level: number; type: string }[];
}

export function analyzeGems(gemData: ArmoryGem | null): GemAnalysis {
  const result: GemAnalysis = {
    totalCount: 0,
    levelDist: new Map(),
    avgLevel: 0,
    skillGems: [],
  };

  if (!gemData?.Gems || !Array.isArray(gemData.Gems)) return result;

  result.totalCount = gemData.Gems.length;

  let levelSum = 0;
  for (const gem of gemData.Gems) {
    if (typeof gem.Level !== "number") continue;
    levelSum += gem.Level;
    const count = result.levelDist.get(gem.Level) || 0;
    result.levelDist.set(gem.Level, count + 1);
  }

  if (result.totalCount > 0) {
    result.avgLevel = Math.round((levelSum / result.totalCount) * 10) / 10;
  }

  if (gemData.Effects && Array.isArray(gemData.Effects)) {
    for (const effect of gemData.Effects) {
      const gem = gemData.Gems.find((g) => g.Slot === effect.GemSlot);
      if (gem) {
        const nameStr = gem.Name ?? "";
        const isAnnihilation = nameStr.includes("멸화") || nameStr.includes("겁화");
        result.skillGems.push({
          name: effect.Name ?? "알 수 없음",
          level: gem.Level,
          type: isAnnihilation ? "딜" : "쿨타임",
        });
      }
    }
  }

  return result;
}

// ─── 장비 평균 품질 계산 ───

const EQUIP_ORDER = ["무기", "투구", "상의", "하의", "장갑", "어깨"];

export function calcAvgQuality(equipment: ArmoryEquipment[]): number {
  if (!Array.isArray(equipment) || equipment.length === 0) return -1;

  const parsed = equipment.map(parseEquipmentTooltip);
  const qualities: number[] = [];

  for (const type of EQUIP_ORDER) {
    const item = parsed.find((e) => e.type === type);
    if (item && item.quality >= 0) {
      qualities.push(item.quality);
    }
  }

  if (qualities.length === 0) return -1;
  return Math.round(qualities.reduce((a, b) => a + b, 0) / qualities.length * 10) / 10;
}

// ─── 전투력 추출 ───

/** Stats 배열에서 전투력(또는 공격력)을 문자열로 반환한다 */
function getCombatPower(profile: ArmoryProfile): string {
  if (profile.Stats && Array.isArray(profile.Stats)) {
    // "전투력" 을 우선 검색, 없으면 "공격력" 사용
    const stat =
      profile.Stats.find((s) => s.Type === "전투력") ??
      profile.Stats.find((s) => s.Type === "공격력");
    if (stat) return stat.Value;
  }
  return "─";
}

// ─── 카드 분석 ───

interface CardSetInfo {
  name: string;
  awakeCount: number;
}

function analyzeCards(cardData: ArmoryCard | null): CardSetInfo[] {
  if (!cardData?.Effects || !Array.isArray(cardData.Effects)) return [];

  const sets: CardSetInfo[] = [];

  for (const effect of cardData.Effects) {
    if (!effect.Items || !Array.isArray(effect.Items)) continue;

    // 가장 높은 각성 단계의 이름을 사용
    const lastItem = effect.Items[effect.Items.length - 1];
    if (lastItem) {
      // "세상을 구하는 빛 30각성합계(6)" → 세트명과 각성 수 추출
      const nameMatch = lastItem.Name.match(/^(.+?)\s*(\d+)각성/);
      if (nameMatch) {
        sets.push({
          name: nameMatch[1].trim(),
          awakeCount: parseInt(nameMatch[2], 10),
        });
      } else {
        sets.push({
          name: lastItem.Name,
          awakeCount: 0,
        });
      }
    }
  }

  return sets;
}

// ─── 캐릭터 Embed ───

export function buildCharacterEmbed(
  profile: ArmoryProfile,
  equipment: ArmoryEquipment[],
  gemData: ArmoryGem | null,
  cardData: ArmoryCard | null
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`📋 ${profile.CharacterName}`)
    .setColor(GOLD_COLOR)
    .setTimestamp();

  // ── 기본 정보 ──
  const combatPower = getCombatPower(profile);
  const basicLines = [
    `🌐 서버　　 **${safe(profile.ServerName)}**`,
    `⚔️ 클래스　 **${safe(profile.CharacterClassName)}**`,
    `📊 아이템　 **${safe(profile.ItemAvgLevel)}**`,
    `🎯 전투Lv　**${profile.CharacterLevel ?? "─"}**`,
    `💪 전투력　 **${combatPower}**`,
  ];
  if (profile.GuildName) basicLines.push(`🏰 길드　　 **${profile.GuildName}**`);
  if (profile.Title) basicLines.push(`🏷️ 칭호　　 **${profile.Title}**`);

  embed.addFields({
    name: "━━━━━ 기본 정보 ━━━━━",
    value: basicLines.join("\n"),
  });

  // ── 장비 정보 ──
  if (Array.isArray(equipment) && equipment.length > 0) {
    const parsed = equipment.map(parseEquipmentTooltip);
    const lines: string[] = [];

    for (const type of EQUIP_ORDER) {
      const item = parsed.find((e) => e.type === type);
      if (item) {
        lines.push(
          `**${item.type}** │ ${item.name}\n` +
            `┗ Lv.**${item.itemLevel}** ┃ 품질 ${qualityBar(item.quality)}`
        );
      }
    }

    const avgQuality = calcAvgQuality(equipment);
    if (avgQuality >= 0) {
      lines.push(`\n📊 **평균 품질: ${avgQuality}**`);
    }

    if (lines.length > 0) {
      const text = lines.join("\n");
      embed.addFields({
        name: "━━━━━ 🛡️ 장비 ━━━━━",
        value: text.length > 1024 ? text.slice(0, 1020) + "..." : text,
      });
    }
  }

  // ── 보석 정보 ──
  const gems = analyzeGems(gemData);
  if (gems.totalCount > 0) {
    const sortedLevels = [...gems.levelDist.entries()].sort((a, b) => b[0] - a[0]);
    const distLines = sortedLevels.map(([lv, cnt]) => `Lv.**${lv}** × ${cnt}개`);

    const gemLines = [
      `총 **${gems.totalCount}**개`,
      distLines.join("　"),
      `📊 **평균 보석 레벨: ${gems.avgLevel}**`,
    ];

    const gemText = gemLines.join("\n");
    embed.addFields({
      name: "━━━━━ 💎 보석 ━━━━━",
      value: gemText.length > 1024 ? gemText.slice(0, 1020) + "..." : gemText,
    });
  }

  // ── 카드 정보 ──
  const cardSets = analyzeCards(cardData);
  if (cardSets.length > 0) {
    const cardLines = cardSets.map((s) =>
      s.awakeCount > 0 ? `**${s.name}** ${s.awakeCount}` : `**${s.name}**`
    );
    const cardText = cardLines.join("\n");
    embed.addFields({
      name: "━━━━━ 🃏 카드 ━━━━━",
      value: cardText.length > 1024 ? cardText.slice(0, 1020) + "..." : cardText,
    });
  }

  return embed;
}

// ─── 경매장 검색 Embed ───

function formatGold(value: number | null | undefined): string {
  if (!value || value <= 0) return "─";
  return `**${value.toLocaleString()}** 골드`;
}

export function buildAuctionSearchEmbed(
  keyword: string,
  items: AuctionItem[]
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`⚔️ 경매장 검색: ${keyword}`)
    .setColor(GOLD_COLOR)
    .setTimestamp();

  if (!Array.isArray(items) || items.length === 0) {
    embed.setDescription("검색 결과가 없습니다.");
    return embed;
  }

  const top5 = items.slice(0, 5);
  const lines = top5.map((item, i) => {
    const info = item.AuctionInfo;
    const parts = [
      `**${i + 1}. ${safe(item.Name)}** (${safe(item.Grade)})`,
    ];

    if (info.BuyPrice > 0) {
      parts.push(`┣ 즉시구매 ${formatGold(info.BuyPrice)}`);
    }
    parts.push(`┣ 시작가　 ${formatGold(info.StartPrice)}`);
    if (info.BidPrice > 0) {
      parts.push(`┣ 현재입찰 ${formatGold(info.BidPrice)}`);
    }
    parts.push(`┣ 입찰수　 ${info.BidCount}건`);
    parts.push(`┗ 마감　　 ${info.EndDate?.replace("T", " ").slice(0, 16) ?? "─"}`);

    return parts.join("\n");
  });

  embed.setDescription(lines.join("\n\n"));
  embed.setFooter({ text: `총 ${items.length}건 중 상위 5건` });

  return embed;
}

// ─── 거래소 검색 Embed ───

export function buildMarketSearchEmbed(
  keyword: string,
  items: MarketItem[]
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`🔍 거래소 검색: ${keyword}`)
    .setColor(GOLD_COLOR)
    .setTimestamp();

  if (!Array.isArray(items) || items.length === 0) {
    embed.setDescription("검색 결과가 없습니다.");
    return embed;
  }

  const top5 = items.slice(0, 5);
  const lines = top5.map((item, i) => {
    return [
      `**${i + 1}. ${safe(item.Name)}** (${safe(item.Grade)})`,
      `┣ 최저가　 **${(item.CurrentMinPrice ?? 0).toLocaleString()}** 골드`,
      `┣ 최근가　 **${(item.RecentPrice ?? 0).toLocaleString()}** 골드`,
      `┣ 전일평균 **${(item.YDayAvgPrice ?? 0).toLocaleString()}** 골드`,
      `┗ 묶음　　 ${item.BundleCount ?? 1}개`,
    ].join("\n");
  });

  embed.setDescription(lines.join("\n\n"));
  embed.setFooter({ text: `총 ${items.length}건 중 상위 5건` });

  return embed;
}

// ─── 시세 Embed (단일) ───

export function buildPriceEmbed(item: MarketItem): EmbedBuilder {
  return new EmbedBuilder()
    .setTitle(`💰 ${safe(item.Name)}`)
    .setColor(GOLD_COLOR)
    .setTimestamp()
    .addFields(
      { name: "등급", value: safe(item.Grade), inline: true },
      { name: "묶음 수량", value: `${item.BundleCount ?? 1}`, inline: true },
      { name: "\u200b", value: "\u200b", inline: true },
      {
        name: "💵 현재 최저가",
        value: `**${(item.CurrentMinPrice ?? 0).toLocaleString()}** 골드`,
        inline: true,
      },
      {
        name: "📈 최근 거래가",
        value: `**${(item.RecentPrice ?? 0).toLocaleString()}** 골드`,
        inline: true,
      },
      {
        name: "📊 전일 평균가",
        value: `**${(item.YDayAvgPrice ?? 0).toLocaleString()}** 골드`,
        inline: true,
      }
    );
}

// ─── 시세 리스트 Embed (상위 3건) ───

export function buildPriceListEmbed(
  keyword: string,
  items: MarketItem[]
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`💰 시세 조회: ${keyword}`)
    .setColor(GOLD_COLOR)
    .setTimestamp();

  if (!Array.isArray(items) || items.length === 0) {
    embed.setDescription("검색 결과가 없습니다.");
    return embed;
  }

  const lines = items.map((item, i) => {
    return [
      `**${i + 1}. ${safe(item.Name)}** (${safe(item.Grade)})`,
      `┣ 최저가　 **${(item.CurrentMinPrice ?? 0).toLocaleString()}** 골드`,
      `┣ 최근가　 **${(item.RecentPrice ?? 0).toLocaleString()}** 골드`,
      `┣ 전일평균 **${(item.YDayAvgPrice ?? 0).toLocaleString()}** 골드`,
      `┗ 묶음　　 ${item.BundleCount ?? 1}개`,
    ].join("\n");
  });

  embed.setDescription(lines.join("\n\n"));
  embed.setFooter({ text: `즉시 구매가 최저 기준 상위 ${items.length}건` });

  return embed;
}

// ─── 보석 시세 리스트 Embed (경매장 기반) ───

export function buildAuctionPriceListEmbed(
  keyword: string,
  items: AuctionItem[]
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setTitle(`💎 보석 시세: ${keyword}`)
    .setColor(GOLD_COLOR)
    .setTimestamp();

  if (!Array.isArray(items) || items.length === 0) {
    embed.setDescription("검색 결과가 없습니다.");
    return embed;
  }

  const lines = items.map((item, i) => {
    const info = item.AuctionInfo;
    const parts = [
      `**${i + 1}. ${safe(item.Name)}** (${safe(item.Grade)})`,
    ];
    if (info.BuyPrice > 0) {
      parts.push(`┣ 즉시구매 ${formatGold(info.BuyPrice)}`);
    }
    parts.push(`┣ 시작가　 ${formatGold(info.StartPrice)}`);
    if (info.BidPrice > 0) {
      parts.push(`┣ 현재입찰 ${formatGold(info.BidPrice)}`);
    }
    parts.push(`┗ 마감　　 ${info.EndDate?.replace("T", " ").slice(0, 16) ?? "─"}`);
    return parts.join("\n");
  });

  embed.setDescription(lines.join("\n\n"));
  embed.setFooter({ text: `즉시 구매가 기준 상위 ${items.length}건` });

  return embed;
}

// ─── 평가 Embed ───

export function buildEvaluateEmbed(
  characterName: string,
  itemLevel: string,
  avgQuality: number,
  avgGemLevel: number,
  grade: string
): EmbedBuilder {
  const gradeEmoji: Record<string, string> = {
    S: "🏆",
    A: "🥇",
    B: "🥈",
    C: "🥉",
  };

  return new EmbedBuilder()
    .setTitle(`📊 캐릭터 평가: ${characterName}`)
    .setColor(GOLD_COLOR)
    .setTimestamp()
    .addFields(
      { name: "📊 아이템 레벨", value: `**${itemLevel}**`, inline: true },
      { name: "🛡️ 평균 장비 품질", value: `**${avgQuality >= 0 ? avgQuality : "─"}**`, inline: true },
      { name: "💎 보석 평균 레벨", value: `**${avgGemLevel > 0 ? avgGemLevel : "─"}**`, inline: true },
      {
        name: "━━━━━ 레이드 준비도 ━━━━━",
        value: `${gradeEmoji[grade] ?? "📋"} **${grade}**`,
      }
    );
}

// ─── 에러 Embed ───

export function buildErrorEmbed(message: string): EmbedBuilder {
  return new EmbedBuilder()
    .setTitle("❌ 오류 발생")
    .setDescription(safe(message))
    .setColor(ERROR_COLOR)
    .setTimestamp();
}
