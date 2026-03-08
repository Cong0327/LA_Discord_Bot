import apiClient from "./apiClient";

// ─── 타입 정의 ───

export interface ChallengeContent {
  Name: string;
  Description: string;
  ContentsType: string;
  MinItemLevel: number;
  StartTime: string;
  EndTime: string;
  Image: string;
  RewardItems: { Name: string; Icon: string; Grade: string; StartTimes: string[] | null }[];
}

export interface CalendarEvent {
  CategoryName: string;
  ContentsName: string;
  ContentsIcon: string;
  MinItemLevel: number;
  StartTimes: string[];
  Location: string;
  RewardItems: { Name: string; Icon: string; Grade: string; StartTimes: string[] | null }[];
}

// ─── API 함수 ───

// GET /gamecontents/challenge-abyss-dungeons — 도전 어비스 던전
export async function getChallengeAbyssDungeons(
  command = "unknown"
): Promise<ChallengeContent[]> {
  const res = await apiClient.get<ChallengeContent[]>("/gamecontents/challenge-abyss-dungeons", {
    _command: command,
  } as any);
  return res.data;
}

// GET /gamecontents/challenge-guardian-raids — 도전 가디언 토벌
export async function getChallengeGuardianRaids(
  command = "unknown"
): Promise<ChallengeContent[]> {
  const res = await apiClient.get<ChallengeContent[]>("/gamecontents/challenge-guardian-raids", {
    _command: command,
  } as any);
  return res.data;
}

// GET /gamecontents/calendar — 프로키온의 나침반 (캘린더 이벤트)
export async function getCalendarEvents(
  command = "unknown"
): Promise<CalendarEvent[]> {
  const res = await apiClient.get<CalendarEvent[]>("/gamecontents/calendar", {
    _command: command,
  } as any);
  return res.data;
}
