import axios, { AxiosInstance, InternalAxiosRequestConfig } from "axios";
import { logApiResponse, logApiError } from "../utils/logger";

const LOSTARK_API_BASE = "https://developer-lostark.game.onstove.com";

// 공통 axios 인스턴스 — 모든 서비스에서 import하여 사용
const apiClient: AxiosInstance = axios.create({
  baseURL: LOSTARK_API_BASE,
  headers: {
    Accept: "application/json",
    Authorization: `bearer ${process.env.LOSTARK_API_KEY}`,
  },
});

// 요청 시작 시각 기록
apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  (config as any)._startTime = Date.now();
  return config;
});

// 응답/에러 로그 자동 기록
apiClient.interceptors.response.use(
  (response) => {
    const duration = Date.now() - ((response.config as any)._startTime || 0);
    const endpoint = response.config.url || "";
    const command = (response.config as any)._command || "unknown";
    logApiResponse(command, endpoint, response.status, duration);
    return response;
  },
  (error) => {
    const config = error.config || {};
    const endpoint = config.url || "";
    const command = config._command || "unknown";
    const status = error.response?.status || 0;
    const message = error.response?.data?.Message || error.message;

    if (status) {
      logApiResponse(command, endpoint, status, Date.now() - (config._startTime || 0));
    }
    logApiError(command, endpoint, `${status} ${message}`);
    return Promise.reject(error);
  }
);

export default apiClient;
