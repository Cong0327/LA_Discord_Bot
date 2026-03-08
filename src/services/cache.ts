import NodeCache from "node-cache";

// TTL 설정 (초 단위)
const TTL = {
  CHARACTER: 300,  // 캐릭터 조회: 5분
  MARKET: 120,     // 경매장/시세 조회: 2분
};

const cache = new NodeCache({ checkperiod: 60 });

export function getCached<T>(key: string): T | undefined {
  return cache.get<T>(key);
}

export function setCache<T>(key: string, value: T, ttl: number): void {
  cache.set(key, value, ttl);
}

export { TTL };
export default cache;
