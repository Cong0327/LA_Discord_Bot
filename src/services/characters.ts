import apiClient from "./apiClient";

// ─── 타입 정의 ───

export interface CharacterProfile {
  CharacterName: string;
  ServerName: string;
  CharacterClassName: string;
  ItemAvgLevel: string;
  ItemMaxLevel: string;
}

// ─── API 함수 ───

// GET /characters/{characterName}/siblings — 캐릭터의 원정대 목록 조회
export async function getCharacterSiblings(
  characterName: string,
  command = "unknown"
): Promise<CharacterProfile[]> {
  const url = `/characters/${encodeURIComponent(characterName)}/siblings`;
  const res = await apiClient.get<CharacterProfile[]>(url, {
    _command: command,
  } as any);
  return res.data;
}
