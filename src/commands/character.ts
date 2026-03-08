import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  AutocompleteInteraction,
} from "discord.js";
import {
  getArmoryProfile,
  getArmoryEquipment,
  getArmoryGems,
  getArmoryCards,
} from "../services/armories";
import { getCharacterSiblings } from "../services/characters";
import { getCached, setCache, TTL } from "../services/cache";
import {
  buildCharacterEmbed,
  buildErrorEmbed,
} from "../utils/embedBuilder";
import { logCommandError } from "../utils/logger";
import type { ArmoryProfile, ArmoryEquipment, ArmoryGem, ArmoryCard } from "../services/armories";

export interface CharacterCacheData {
  profile: ArmoryProfile;
  equipment: ArmoryEquipment[];
  gems: ArmoryGem | null;
  cards: ArmoryCard | null;
}

export const data = new SlashCommandBuilder()
  .setName("캐릭터")
  .setDescription("로스트아크 캐릭터 정보를 조회합니다.")
  .addStringOption((opt) =>
    opt
      .setName("캐릭터명")
      .setDescription("조회할 캐릭터 이름")
      .setRequired(true)
      .setAutocomplete(true)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const characterName = interaction.options.getString("캐릭터명", true);

  try {
    await interaction.deferReply();
  } catch {
    return;
  }

  // 캐시 확인
  const cacheKey = `char:${characterName}`;
  const cached = getCached<CharacterCacheData>(cacheKey);

  if (cached) {
    try {
      const embed = buildCharacterEmbed(
        cached.profile,
        cached.equipment,
        cached.gems,
        cached.cards
      );
      embed.setFooter({ text: "📦 캐시된 데이터 (5분)" });
      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      logCommandError("캐릭터(캐시-Embed)", err);
    }
    return;
  }

  // API 병렬 호출
  let profile: ArmoryProfile | null;
  let equipment: ArmoryEquipment[];
  let gems: ArmoryGem | null;
  let cards: ArmoryCard | null;

  try {
    [profile, equipment, gems, cards] = await Promise.all([
      getArmoryProfile(characterName, "캐릭터"),
      getArmoryEquipment(characterName, "캐릭터"),
      getArmoryGems(characterName, "캐릭터"),
      getArmoryCards(characterName, "캐릭터"),
    ]);
  } catch (error: any) {
    logCommandError("캐릭터(API)", error);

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

  // 캐시 저장 & Embed 생성
  try {
    setCache(cacheKey, { profile, equipment, gems, cards }, TTL.CHARACTER);
    const embed = buildCharacterEmbed(profile, equipment, gems, cards);
    await interaction.editReply({ embeds: [embed] });
  } catch (err) {
    logCommandError("캐릭터(Embed)", err);
    try {
      await interaction.editReply({
        embeds: [
          buildErrorEmbed(
            `**${characterName}** 데이터를 불러왔으나 표시 중 오류가 발생했습니다.\n` +
              `오류: ${err instanceof Error ? err.message : String(err)}`
          ),
        ],
      });
    } catch { /* interaction 만료 시 무시 */ }
  }
}

// 캐릭터명 자동완성
export async function autocomplete(interaction: AutocompleteInteraction) {
  const focused = interaction.options.getFocused();
  if (focused.length < 2) return interaction.respond([]);

  const cacheKey = `siblings:${focused}`;
  const cached = getCached<{ name: string; info: string }[]>(cacheKey);

  if (cached) {
    const filtered = cached
      .filter((s) => s.name.includes(focused) || s.info.includes(focused))
      .slice(0, 25);

    return interaction.respond(
      filtered.map((s) => ({ name: s.name.slice(0, 100), value: s.info }))
    );
  }

  try {
    const profiles = await Promise.race([
      getCharacterSiblings(focused, "자동완성"),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("autocomplete timeout")), 2500)
      ),
    ]);

    const siblings = profiles.map((p) => ({
      name: `${p.CharacterName} (${p.ServerName} / ${p.CharacterClassName} / Lv.${p.ItemAvgLevel})`,
      info: p.CharacterName,
    }));
    setCache(cacheKey, siblings, TTL.CHARACTER);

    const filtered = siblings
      .filter((s) => s.name.includes(focused) || s.info.includes(focused))
      .slice(0, 25);

    await interaction.respond(
      filtered.map((s) => ({ name: s.name.slice(0, 100), value: s.info }))
    );
  } catch {
    try {
      await interaction.respond([]);
    } catch { /* interaction 이미 만료 시 무시 */ }
  }
}
