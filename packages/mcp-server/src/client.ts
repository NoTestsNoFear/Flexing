/**
 * HTTP client for the Flexing API.
 * Handles auth, base URL, and error formatting.
 */

const DEFAULT_BASE_URL = "https://flexing.dev";

export interface FlexingClientConfig {
  apiKey: string;
  baseUrl?: string;
}

export interface FlexingResponse<T = unknown> {
  data?: T;
  error?: string;
  status: number;
}

export class FlexingClient {
  private apiKey: string;
  private baseUrl: string;

  constructor(config: FlexingClientConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  async get<T = unknown>(path: string): Promise<FlexingResponse<T>> {
    return this.request<T>("GET", path);
  }

  async post<T = unknown>(
    path: string,
    body?: Record<string, unknown>
  ): Promise<FlexingResponse<T>> {
    return this.request<T>("POST", path, body);
  }

  async delete<T = unknown>(
    path: string,
    body?: Record<string, unknown>
  ): Promise<FlexingResponse<T>> {
    return this.request<T>("DELETE", path, body);
  }

  private async request<T>(
    method: string,
    path: string,
    body?: Record<string, unknown>
  ): Promise<FlexingResponse<T>> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
    };

    try {
      const response = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });

      const status = response.status;

      if (status === 429) {
        const retryAfter = response.headers.get("Retry-After");
        const json = await response.json().catch(() => ({}));
        return {
          error: `Rate limited. ${retryAfter ? `Retry after ${retryAfter} seconds.` : ""}${json.error ? ` ${json.error}` : ""}`,
          status,
        };
      }

      if (!response.ok) {
        const json = await response.json().catch(() => ({}));
        return {
          error:
            json.error ?? `Request failed with status ${status}`,
          status,
        };
      }

      const json = await response.json();
      return { data: json.data ?? json, status };
    } catch (err) {
      return {
        error: `Network error: ${err instanceof Error ? err.message : String(err)}`,
        status: 0,
      };
    }
  }
}
