import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import {
  getArmoryProfile,
  getArmoryEquipment,
  getArmoryGems,
} from "../services/armories";
import { getCached, setCache, TTL } from "../services/cache";
import {
  calcAvgQuality,
  analyzeGems,
  buildEvaluateEmbed,
  buildErrorEmbed,
} from "../utils/embedBuilder";
import { logCommandError } from "../utils/logger";
import type { CharacterCacheData } from "./character";
import type { ArmoryProfile, ArmoryEquipment, ArmoryGem } from "../services/armories";

export const data = new SlashCommandBuilder()
  .setName("평가")
  .setDescription("캐릭터 스펙을 분석하여 레이드 준비도를 평가합니다.")
  .addStringOption((opt) =>
    opt
      .setName("캐릭터명")
      .setDescription("평가할 캐릭터 이름")
      .setRequired(true)
  );

// ─── 등급 산정 ───

function calcGrade(itemLevel: number, avgQuality: number, avgGemLevel: number): string {
  let score = 0;

  // 아이템 레벨 점수 (40점 만점)
  if (itemLevel >= 1680) score += 40;
  else if (itemLevel >= 1640) score += 35;
  else if (itemLevel >= 1620) score += 30;
  else if (itemLevel >= 1600) score += 20;
  else score += 10;

  // 평균 장비 품질 점수 (30점 만점)
  if (avgQuality >= 90) score += 30;
  else if (avgQuality >= 70) score += 25;
  else if (avgQuality >= 50) score += 15;
  else if (avgQuality >= 0) score += 5;

  // 보석 평균 레벨 점수 (30점 만점)
  if (avgGemLevel >= 10) score += 30;
  else if (avgGemLevel >= 8) score += 25;
  else if (avgGemLevel >= 7) score += 15;
  else if (avgGemLevel > 0) score += 5;

  if (score >= 85) return "S";
  if (score >= 65) return "A";
  if (score >= 40) return "B";
  return "C";
}

export async function execute(interaction: ChatInputCommandInteraction) {
  const characterName = interaction.options.getString("캐릭터명", true);

  try {
    await interaction.deferReply();
  } catch {
    return;
  }

  // 캐릭터 캐시 재사용
  const cacheKey = `char:${characterName}`;
  let profile: ArmoryProfile | null;
  let equipment: ArmoryEquipment[];
  let gems: ArmoryGem | null;

  const cached = getCached<CharacterCacheData>(cacheKey);

  if (cached) {
    profile = cached.profile;
    equipment = cached.equipment;
    gems = cached.gems;
  } else {
    try {
      [profile, equipment, gems] = await Promise.all([
        getArmoryProfile(characterName, "평가"),
        getArmoryEquipment(characterName, "평가"),
        getArmoryGems(characterName, "평가"),
      ]);
    } catch (error: any) {
      logCommandError("평가(API)", error);

      const status = error.response?.status;
      const apiMsg = error.response?.data?.Message;

      const msg =
        status === 404
          ? `**${characterName}** 캐릭터를 찾을 수 없습니다.`
          : status === 429
            ? "API 요청 한도를 초과했습니다.\n잠시 후 다시 시도해주세요."
            : status === 503
              ? "로스트아크 API 서버가 점검 중입니다."
              : `API 호출 중 오류가 발생했습니다.\n상태: ${status ?? "알 수 없음"}${apiMsg ? `\n메시지: ${apiMsg}` : ""}`;

      try {
        await interaction.editReply({ embeds: [buildErrorEmbed(msg)] });
      } catch { /* interaction 만료 시 무시 */ }
      return;
    }

    if (!profile) {
      try {
        await interaction.editReply({
          embeds: [buildErrorEmbed(`**${characterName}** 캐릭터를 찾을 수 없습니다.`)],
        });
      } catch { /* interaction 만료 시 무시 */ }
      return;
    }

    // 캐시 저장 (cards는 없으므로 null)
    setCache(cacheKey, { profile, equipment, gems, cards: null }, TTL.CHARACTER);
  }

  if (!profile) {
    try {
      await interaction.editReply({
        embeds: [buildErrorEmbed(`**${characterName}** 캐릭터를 찾을 수 없습니다.`)],
      });
    } catch { /* interaction 만료 시 무시 */ }
    return;
  }

  // 스펙 계산
  const itemLevel = parseFloat(profile.ItemAvgLevel?.replace(",", "") ?? "0");
  const avgQuality = calcAvgQuality(equipment);
  const gemAnalysis = analyzeGems(gems);
  const grade = calcGrade(itemLevel, avgQuality, gemAnalysis.avgLevel);

  try {
    const embed = buildEvaluateEmbed(
      profile.CharacterName,
      profile.ItemAvgLevel ?? "─",
      avgQuality,
      gemAnalysis.avgLevel,
      grade
    );
    await interaction.editReply({ embeds: [embed] });
  } catch (err) {
    logCommandError("평가(Embed)", err);
    try {
      await interaction.editReply({
        embeds: [buildErrorEmbed("평가 결과 표시 중 오류가 발생했습니다.")],
      });
    } catch { /* interaction 만료 시 무시 */ }
  }
}
