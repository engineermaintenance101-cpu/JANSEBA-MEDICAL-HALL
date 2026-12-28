let authToken: string | null = null;
let onUnauthorizedHandler: ((message: string) => void) | null = null;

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
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }
  const res = await fetch(url, {
    ...options,
    headers,
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { error: 'সার্ভার থেকে অপ্রত্যাশিত উত্তর পাওয়া গেছে।' };
  }

  if (!res.ok) {
    const errMsg = typeof json.error === 'string' ? json.error : 'অনুরোধ সম্পন্ন করা যায়নি।';
    if (res.status === 401 && onUnauthorizedHandler && !url.startsWith('/api/auth/login') && !url.startsWith('/api/auth/setup')) {
      authToken = null;
      onUnauthorizedHandler(errMsg);
    }
    throw new ApiError(errMsg, res.status, json);
  }

  return json as T;
}
