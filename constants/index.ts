export const BPOM_BASE_URL = "https://cekbpom.pom.go.id";
export const BPOM_LIST_ENDPOINT = `${BPOM_BASE_URL}/produk-dt/all`;
export const BPOM_DETAIL_ENDPOINT = `${BPOM_BASE_URL}/produk`;

export const HALAL_BASE_URL = "https://bpjph.halal.go.id";
export const HALAL_SEARCH_ENDPOINT = `${HALAL_BASE_URL}/cari/sertifikat`;

export const CACHE_MAX_AGE_HARI = 7;
export const SYNC_LOG_MAX_AGE_HARI = 30;
export const REQUEST_TIMEOUT_MS = 30_000;
export const RATE_LIMIT_DELAY_MS = 1_000;
export const API_KEY_HEADER = "x-api-key";
export const API_KEY_DASHBOARD = process.env.DASHBOARD_API_KEY ?? "";
export const API_KEY_WEBHOOK = process.env.WEBHOOK_API_KEY ?? "";
export const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "*";
export const IP_PRIVATE_REGEX = /^(127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|169\.254\.|0\.|localhost|\[::1\])/;
