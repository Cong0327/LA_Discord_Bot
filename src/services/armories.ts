import apiClient from "./apiClient";

// ─── 타입 정의 ───

export interface ArmoryProfile {
  CharacterName: string;
  ServerName: string;
  CharacterClassName: string;
  CharacterLevel: number;
  ItemAvgLevel: string;
  ItemMaxLevel: string;
  Title: string | null;
  GuildName: string | null;
  TownLevel: number | null;
  TownName: string | null;
  UsingSkillPoint: number;
  TotalSkillPoint: number;
  ExpeditionLevel: number;
  PvpGradeName: string;
  Stats: ArmoryStats[];
  Tendencies: ArmoryTendency[];
}

export interface ArmoryStats {
  Type: string;
  Value: string;
  Tooltip: string[];
}

export interface ArmoryTendency {
  Type: string;
  Point: number;
  MaxPoint: number;
}

export interface ArmoryEquipment {
  Type: string;
  Name: string;
  Icon: string;
  Grade: string;
  Tooltip: string;
}

export interface ArmorySkill {
  Name: string;
  Icon: string;
  Level: number;
  Type: string;
  Tooltip: string;
  Tripods: ArmoryTripod[];
  Rune: ArmoryRune | null;
}

export interface ArmoryTripod {
  Tier: number;
  Slot: number;
  Name: string;
  Icon: string;
  Level: number;
  IsSelected: boolean;
  Tooltip: string;
}

export interface ArmoryRune {
  Name: string;
  Icon: string;
  Grade: string;
  Tooltip: string;
}

export interface ArmoryEngraving {
  Engravings: { Slot: number; Name: string; Icon: string; Tooltip: string }[] | null;
  Effects: { Name: string; Description: string }[] | null;
}

export interface ArmoryCard {
  Cards: { Slot: number; Name: string; Icon: string; AwakeCount: number; AwakeTotal: number; Grade: string; Tooltip: string }[];
  Effects: { Index: number; CardSlots: number[]; Items: { Name: string; Description: string }[] }[];
}

export interface ArmoryGem {
  Gems: { Slot: number; Name: string; Icon: string; Level: number; Grade: string; Tooltip: string }[];
  Effects: { GemSlot: number; Name: string; Description: string; Icon: string; Tooltip: string }[];
}

export interface CollectiblePoint {
  Type: string;
  Icon: string;
  Point: number;
  MaxPoint: number;
}

// ─── API 함수 ───

// GET /armories/characters/{characterName}/profiles — 캐릭터 프로필
export async function getArmoryProfile(
  characterName: string,
  command = "unknown"
): Promise<ArmoryProfile | null> {
  const url = `/armories/characters/${encodeURIComponent(characterName)}/profiles`;
  const res = await apiClient.get<ArmoryProfile>(url, { _command: command } as any);
  return res.data;
}

// GET /armories/characters/{characterName}/equipment — 장착 장비
export async function getArmoryEquipment(
  characterName: string,
  command = "unknown"
): Promise<ArmoryEquipment[]> {
  const url = `/armories/characters/${encodeURIComponent(characterName)}/equipment`;
  const res = await apiClient.get<ArmoryEquipment[]>(url, { _command: command } as any);
  return res.data;
}

// GET /armories/characters/{characterName}/combat-skills — 전투 스킬
export async function getArmorySkills(
  characterName: string,
  command = "unknown"
): Promise<ArmorySkill[]> {
  const url = `/armories/characters/${encodeURIComponent(characterName)}/combat-skills`;
  const res = await apiClient.get<ArmorySkill[]>(url, { _command: command } as any);
  return res.data;
}

// GET /armories/characters/{characterName}/engravings — 각인
export async function getArmoryEngravings(
  characterName: string,
  command = "unknown"
): Promise<ArmoryEngraving | null> {
  const url = `/armories/characters/${encodeURIComponent(characterName)}/engravings`;
  const res = await apiClient.get<ArmoryEngraving>(url, { _command: command } as any);
  return res.data;
}

// GET /armories/characters/{characterName}/cards — 카드
export async function getArmoryCards(
  characterName: string,
  command = "unknown"
): Promise<ArmoryCard | null> {
  const url = `/armories/characters/${encodeURIComponent(characterName)}/cards`;
  const res = await apiClient.get<ArmoryCard>(url, { _command: command } as any);
  return res.data;
}

// GET /armories/characters/{characterName}/gems — 보석
export async function getArmoryGems(
  characterName: string,
  command = "unknown"
): Promise<ArmoryGem | null> {
  const url = `/armories/characters/${encodeURIComponent(characterName)}/gems`;
  const res = await apiClient.get<ArmoryGem>(url, { _command: command } as any);
  return res.data;
}

// GET /armories/characters/{characterName}/collectibles — 수집품
export async function getArmoryCollectibles(
  characterName: string,
  command = "unknown"
): Promise<CollectiblePoint[]> {
  const url = `/armories/characters/${encodeURIComponent(characterName)}/collectibles`;
  const res = await apiClient.get<CollectiblePoint[]>(url, { _command: command } as any);
  return res.data;
}
