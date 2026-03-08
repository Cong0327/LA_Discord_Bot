import apiClient from "./apiClient";

// ─── 타입 정의 ───

export interface AuctionRequestBody {
  Sort?: string;
  CategoryCode: number;
  ItemTier?: number;
  ItemGrade?: string;
  ItemName?: string;
  PageNo?: number;
  SortCondition?: string;
}

export interface AuctionItem {
  Name: string;
  Grade: string;
  Tier: number;
  Icon: string;
  GradeQuality: number;
  AuctionInfo: {
    StartPrice: number;
    BuyPrice: number;
    BidPrice: number;
    EndDate: string;
    BidCount: number;
    BidStartPrice: number;
    IsCompetitive: boolean;
    TradeAllowCount: number;
  };
  Options: { Type: string; OptionName: string; OptionNameTripod: string; Value: number; IsPenalty: boolean; ClassName: string }[];
}

export interface AuctionResponse {
  PageNo: number;
  PageSize: number;
  TotalCount: number;
  Items: AuctionItem[];
}

export interface AuctionOption {
  MaxItemLevel: number;
  ItemGradeQualities: number[];
  ItemGrades: string[];
  ItemTiers: number[];
  Categories: { Code: number; CodeName: string; Subs: { Code: number; CodeName: string }[] }[];
}

// ─── API 함수 ───

// POST /auctions/items — 경매장 아이템 검색
export async function searchAuctionItems(
  body: AuctionRequestBody,
  command = "unknown"
): Promise<AuctionResponse> {
  const res = await apiClient.post<AuctionResponse>("/auctions/items", body, {
    _command: command,
  } as any);
  return res.data;
}

// GET /auctions/options — 경매장 검색 옵션 (카테고리, 등급 등)
export async function getAuctionOptions(
  command = "unknown"
): Promise<AuctionOption> {
  const res = await apiClient.get<AuctionOption>("/auctions/options", {
    _command: command,
  } as any);
  return res.data;
}
