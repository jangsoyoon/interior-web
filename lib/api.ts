/**
 * API 호출 공통: 같은 주소(/api → Spring 프록시)라서 세션 쿠키가 자동으로 붙는다.
 * 상태를 바꾸는 요청(POST·PATCH·DELETE)에는 CSRF 토큰을 헤더로 붙인다.
 * 서버는 XSRF-TOKEN 쿠키를 주고, 같은 값을 X-XSRF-TOKEN 헤더로 돌려받아 비교한다 (다른 사이트는 이 쿠키를 못 읽는다).
 */

/** 서버 에러 (RFC 7807: { title, status, detail, code }). 화면은 메시지가 아니라 code 로 분기한다 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    message: string,
    /** 서버가 함께 준 값 (예: 계정 연결 충돌의 otherNickname) */
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

function csrfToken(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    const token = csrfToken();
    if (token) headers["X-XSRF-TOKEN"] = token;
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, null, "서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요");
  }

  const text = await response.text();
  const data = text ? safeJson(text) : null;
  if (!response.ok) {
    const problem = (data ?? {}) as { detail?: string; title?: string; code?: string } & Record<string, unknown>;
    throw new ApiError(
      response.status,
      problem.code ?? null,
      problem.detail ?? problem.title ?? `요청을 처리하지 못했어요 (${response.status})`,
      problem,
    );
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** 사진 같은 파일 업로드 (multipart). Content-Type 은 브라우저가 경계값과 함께 정한다 */
async function upload<T>(path: string, form: FormData): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = csrfToken();
  if (token) headers["X-XSRF-TOKEN"] = token;
  let response: Response;
  try {
    response = await fetch(path, { method: "POST", headers, body: form, credentials: "same-origin" });
  } catch {
    throw new ApiError(0, null, "서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요");
  }
  const text = await response.text();
  const data = text ? safeJson(text) : null;
  if (!response.ok) {
    const problem = (data ?? {}) as { detail?: string; title?: string; code?: string } & Record<string, unknown>;
    throw new ApiError(response.status, problem.code ?? null, problem.detail ?? problem.title ?? "올리지 못했어요", problem);
  }
  return data as T;
}

export const api = {
  upload,
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  delete: <T>(path: string) => request<T>("DELETE", path),
};

/** 문자열 쿼리 만들기 */
export function query(params: Record<string, string>): string {
  return new URLSearchParams(params).toString();
}
