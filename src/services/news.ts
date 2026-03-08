import apiClient from "./apiClient";

// ─── 타입 정의 ───

export interface NewsArticle {
  Title: string;
  Date: string;
  Link: string;
  Type: string;
}

// ─── API 함수 ───

// GET /news/notices — 공지사항
export async function getNotices(
  command = "unknown"
): Promise<NewsArticle[]> {
  const res = await apiClient.get<NewsArticle[]>("/news/notices", {
    _command: command,
  } as any);
  return res.data;
}

// GET /news/events — 이벤트
export async function getEvents(
  command = "unknown"
): Promise<NewsArticle[]> {
  const res = await apiClient.get<NewsArticle[]>("/news/events", {
    _command: command,
  } as any);
  return res.data;
}
