import apiClient from "./apiClient";

// ─── 타입 정의 ───

export interface MarketRequestBody {
  Sort?: string;
  CategoryCode: number;
  CharacterClass?: string;
  ItemTier?: number;
  ItemGrade?: string;
  ItemName?: string;
  PageNo?: number;
  SortCondition?: string;
}

export interface MarketItem {
  Id: number;
  Name: string;
  Grade: string;
  Icon: string;
  BundleCount: number;
  TradeRemainCount: number | null;
  YDayAvgPrice: number;
  RecentPrice: number;
  CurrentMinPrice: number;
}

export interface MarketResponse {
  PageNo: number;
  PageSize: number;
  TotalCount: number;
  Items: MarketItem[];
}

export interface MarketOption {
  Categories: { Code: number; CodeName: string; Subs: { Code: number; CodeName: string }[] }[];
  ItemGrades: string[];
  ItemTiers: number[];
  Classes: string[];
}

// ─── API 함수 ───

// POST /markets/items — 거래소 아이템 검색
export async function searchMarketItems(
  body: MarketRequestBody,
  command = "unknown"
): Promise<MarketResponse> {
  const res = await apiClient.post<MarketResponse>("/markets/items", body, {
    _command: command,
  } as any);
  return res.data;
}

// GET /markets/options — 거래소 검색 옵션
export async function getMarketOptions(
  command = "unknown"
): Promise<MarketOption> {
  const res = await apiClient.get<MarketOption>("/markets/options", {
    _command: command,
  } as any);
  return res.data;
}

// GET /markets/items/{itemId} — 특정 아이템 시세 조회
export async function getMarketItemById(
  itemId: number,
  command = "unknown"
): Promise<MarketItem[]> {
  const res = await apiClient.get<MarketItem[]>(`/markets/items/${itemId}`, {
    _command: command,
  } as any);
  return res.data;
}
