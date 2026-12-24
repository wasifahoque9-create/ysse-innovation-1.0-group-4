import { clearStoredToken, getStoredToken } from "./auth";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "/api/v1"
).replace(/\/+$/, "");

export interface ValidationErrorItem {
  field: string;
  message: string;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly errors?: ValidationErrorItem[];

  constructor(
    status: number,
    message: string,
    errors?: ValidationErrorItem[],
  ) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: ValidationErrorItem[];
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | undefined>;
  auth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", body, query, auth = true } = options;

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:3000";
  const url = new URL(
    API_BASE_URL.startsWith("http")
      ? `${API_BASE_URL}${path}`
      : `${origin}${API_BASE_URL}${path}`,
  );
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, value);
      }
    }
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method,
      headers,
      credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      "Unable to reach the LearnX server. Please check your connection.",
    );
  }

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }

  if (response.status === 401 && auth) {
    clearStoredToken();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("learnx:unauthorized"));
    }
  }

  if (!response.ok || !payload?.success) {
    throw new ApiError(
      response.status,
      payload?.message || `Request failed (${response.status})`,
      payload?.errors,
    );
  }

  return payload.data as T;
}
