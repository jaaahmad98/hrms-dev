/**
 * Runtime config from Vite env (set at build time via .env.production).
 */
const rawApiBase = import.meta.env.VITE_API_BASE_URL?.trim() || 'https://api.hrms.metadev.my/api';

/** API root including /api suffix, no trailing slash */
export const API_BASE_URL = rawApiBase.replace(/\/$/, '');

/** Origin for media/file URLs (scheme + host, no /api) */
export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export const IS_PRODUCTION = import.meta.env.PROD;
