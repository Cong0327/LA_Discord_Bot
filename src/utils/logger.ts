import fs from "fs";
import path from "path";

const LOG_DIR = path.join(process.cwd(), "logs");
const MAX_DAYS = 7;

// 오늘 날짜 문자열 (YYYY-MM-DD)
function getDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// 현재 시각 문자열 (HH:mm:ss)
function getTimeString(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, "0");
  const m = String(now.getMinutes()).padStart(2, "0");
  const s = String(now.getSeconds()).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

// logs 폴더 생성
function ensureLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

// 7일 초과 로그 파일 삭제
function cleanOldLogs(): void {
  if (!fs.existsSync(LOG_DIR)) return;

  const files = fs.readdirSync(LOG_DIR).filter((f) => f.endsWith(".log"));
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - MAX_DAYS);

  for (const file of files) {
    // 파일명에서 날짜 추출 (api-2026-03-08.log -> 2026-03-08)
    const match = file.match(/(\d{4}-\d{2}-\d{2})/);
    if (!match) continue;

    const fileDate = new Date(match[1]);
    if (fileDate < cutoff) {
      fs.unlinkSync(path.join(LOG_DIR, file));
      console.log(`[로그] 만료된 로그 삭제: ${file}`);
    }
  }
}

// 로그를 파일에 기록
function writeLog(category: string, message: string): void {
  ensureLogDir();

  const dateStr = getDateString();
  const timeStr = getTimeString();
  const fileName = `${category}-${dateStr}.log`;
  const filePath = path.join(LOG_DIR, fileName);
  const line = `[${dateStr} ${timeStr}] ${message}\n`;

  fs.appendFileSync(filePath, line, "utf-8");
}

// API 요청 로그
export function logApiRequest(
  userId: string,
  userName: string,
  command: string,
  endpoint: string,
  params?: string
): void {
  const detail = params ? `${endpoint} | params: ${params}` : endpoint;
  writeLog("api", `[요청] ${userName}(${userId}) | /${command} | ${detail}`);
}

// API 응답 로그
export function logApiResponse(
  command: string,
  endpoint: string,
  status: number,
  duration: number
): void {
  writeLog(
    "api",
    `[응답] /${command} | ${endpoint} | status: ${status} | ${duration}ms`
  );
}

// API 에러 로그
export function logApiError(
  command: string,
  endpoint: string,
  error: string
): void {
  writeLog("api", `[에러] /${command} | ${endpoint} | ${error}`);
}

// 커맨드 실행 중 발생한 에러 상세 로그
export function logCommandError(
  command: string,
  error: unknown
): void {
  if (error instanceof Error) {
    writeLog(
      "api",
      `[커맨드에러] /${command} | ${error.name}: ${error.message}\n` +
        `  Stack: ${error.stack ?? "없음"}`
    );
  } else {
    writeLog("api", `[커맨드에러] /${command} | ${String(error)}`);
  }
}

// 시세 조회 결과 로그
export function logPriceResult(
  itemName: string,
  rawData: unknown
): void {
  writeLog(
    "api",
    `[시세결과] ${itemName} | ${JSON.stringify(rawData)}`
  );
}

// 앱 시작 시 오래된 로그 정리
export function initLogger(): void {
  ensureLogDir();
  cleanOldLogs();
  console.log("[로그] 로거 초기화 완료 (logs/ 폴더, 최대 7일 보관)");
}
