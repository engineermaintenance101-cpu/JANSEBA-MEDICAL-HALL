import { Capacitor } from '@capacitor/core';
import { handleOfflineApiRequest, OfflineHttpError } from './offline/offlineApi';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const FORCE_OFFLINE = import.meta.env.VITE_OFFLINE_MODE === 'true';

let authToken: string | null = null;
let onUnauthorizedHandler: ((message: string) => void) | null = null;

export function isOfflineMode(): boolean {
  return FORCE_OFFLINE || (Capacitor.isNativePlatform() && !API_BASE_URL);
}

export function getApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export function setOnUnauthorized(handler: (message: string) => void): void {
  onUnauthorizedHandler = handler;
}

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T = unknown>(
  url: string,
  options: RequestInit & { silentUnauthorized?: boolean } = {}
): Promise<T> {
  const { silentUnauthorized = false, ...fetchOptions } = options;

  if (isOfflineMode()) {
    try {
      return await handleOfflineApiRequest<T>(url, fetchOptions, authToken);
    } catch (err) {
      if (err instanceof OfflineHttpError) {
        if (
          err.status === 401 &&
          !silentUnauthorized &&
          onUnauthorizedHandler &&
          !url.startsWith('/api/auth/login') &&
          !url.startsWith('/api/auth/setup') &&
          !url.startsWith('/api/auth/signup')
        ) {
          authToken = null;
          onUnauthorizedHandler(err.message);
        }
        throw new ApiError(err.message, err.status, err.data);
      }
      throw new ApiError(
        (err as Error).message || 'লোকাল ডাটাবেসে কাজটি সম্পন্ন করা যায়নি।',
        500
      );
    }
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError('ইন্টারনেট সংযোগ নেই। অনুগ্রহ করে সংযোগ পরীক্ষা করে পুনরায় চেষ্টা করুন।', 0);
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((fetchOptions.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  let res: Response;
  try {
    res = await fetch(getApiUrl(url), {
      ...fetchOptions,
      credentials: 'include',
      headers,
    });
  } catch {
    throw new ApiError(
      'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি। ইন্টারনেট সংযোগ ও সার্ভার ঠিকানা যাচাই করুন।',
      0
    );
  }

  const text = await res.text();
  let json: Record<string, unknown> = {};
  let isJson = false;
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
      isJson = true;
    } catch {
      json = {};
      isJson = false;
    }
  }

  if (!res.ok) {
    const errMsg =
      typeof json.error === 'string'
        ? json.error
        : 'অনুরোধ সম্পন্ন করা যায়নি।';
    if (
      res.status === 401 &&
      !silentUnauthorized &&
      onUnauthorizedHandler &&
      !url.startsWith('/api/auth/login') &&
      !url.startsWith('/api/auth/setup') &&
      !url.startsWith('/api/auth/signup')
    ) {
      authToken = null;
      onUnauthorizedHandler(errMsg);
    }
    throw new ApiError(errMsg, res.status, json);
  }

  if (!isJson) {
    const isHtml = /^\s*</.test(text);
    throw new ApiError(
      isHtml
        ? 'সার্ভারের ঠিকানা (VITE_API_BASE_URL) সঠিকভাবে সেট করা নেই। অনুগ্রহ করে লাইভ সার্ভার URL দিয়ে পুনরায় APK তৈরি করুন।'
        : 'সার্ভার থেকে অপ্রত্যাশিত উত্তর পাওয়া গেছে।',
      0
    );
  }

  return json as T;
}
