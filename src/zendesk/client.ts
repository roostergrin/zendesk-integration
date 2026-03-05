import { AppError, ZendeskApiError, delay, isNetworkError, isRetriableStatus, parseRetryAfterMs } from "./errors.js";
import type {
  RawZendeskUser,
  ZendeskCommentsResponse,
  ZendeskSearchResponse,
  ZendeskTicketListResponse,
  ZendeskTicketResponse,
  ZendeskUploadResponse,
  ZendeskUserResponse,
  ZendeskViewListResponse
} from "./types.js";

export interface ZendeskClientConfig {
  baseUrl: string;
  email: string;
  apiToken: string;
  timeoutMs: number;
  userAgent: string;
}

interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  rawBody?: BodyInit;
  contentType?: string;
}

export class ZendeskClient {
  private readonly authHeader: string;
  private readonly userCache = new Map<number, RawZendeskUser | null>();
  private readonly maxAttempts = 3;

  public constructor(private readonly config: ZendeskClientConfig) {
    this.authHeader = `Basic ${Buffer.from(`${config.email}/token:${config.apiToken}`).toString("base64")}`;
  }

  public async getCurrentUser(): Promise<RawZendeskUser> {
    const response = await this.request<ZendeskUserResponse>("GET", "/api/v2/users/me.json");
    this.userCache.set(response.user.id, response.user);
    return response.user;
  }

  public async getUser(userId: number): Promise<RawZendeskUser | null> {
    const cached = this.userCache.get(userId);
    if (cached !== undefined) {
      return cached;
    }

    try {
      const response = await this.request<ZendeskUserResponse>("GET", `/api/v2/users/${userId}.json`);
      this.userCache.set(userId, response.user);
      return response.user;
    } catch (error) {
      if (error instanceof AppError && error.status === 404) {
        this.userCache.set(userId, null);
        return null;
      }

      throw error;
    }
  }

  public async getUsers(userIds: number[]): Promise<Map<number, RawZendeskUser | null>> {
    const entries = await Promise.all(
      userIds.map(async (userId) => {
        const user = await this.getUser(userId);
        return [userId, user] as const;
      })
    );

    return new Map(entries);
  }

  public listAssignedTickets(userId: number, pageSize: number, page: number): Promise<ZendeskTicketListResponse> {
    return this.request("GET", `/api/v2/users/${userId}/tickets/assigned.json`, {
      query: {
        page,
        per_page: pageSize
      }
    });
  }

  public listViews(pageSize: number, page: number): Promise<ZendeskViewListResponse> {
    return this.request("GET", "/api/v2/views.json", {
      query: {
        page,
        per_page: pageSize
      }
    });
  }

  public listViewTickets(viewId: number, pageSize: number, page: number): Promise<ZendeskTicketListResponse> {
    return this.request("GET", `/api/v2/views/${viewId}/tickets.json`, {
      query: {
        page,
        per_page: pageSize
      }
    });
  }

  public searchTickets(query: string, pageSize: number, page: number): Promise<ZendeskSearchResponse> {
    return this.request("GET", "/api/v2/search.json", {
      query: {
        query,
        page,
        per_page: pageSize
      }
    });
  }

  public getTicket(ticketId: number): Promise<ZendeskTicketResponse> {
    return this.request("GET", `/api/v2/tickets/${ticketId}.json`);
  }

  public getTicketComments(ticketId: number, commentLimit: number): Promise<ZendeskCommentsResponse> {
    return this.request("GET", `/api/v2/tickets/${ticketId}/comments.json`, {
      query: {
        page: 1,
        per_page: commentLimit
      }
    });
  }

  public async uploadFile(fileName: string, contentType: string, data: Uint8Array): Promise<ZendeskUploadResponse["upload"]> {
    const response = await this.request<ZendeskUploadResponse>("POST", "/api/v2/uploads.json", {
      query: {
        filename: fileName
      },
      rawBody: Buffer.from(data),
      contentType
    });

    return response.upload;
  }

  public postInternalNote(ticketId: number, body: string, uploadTokens: string[] = []): Promise<ZendeskTicketResponse> {
    return this.request("PUT", `/api/v2/tickets/${ticketId}.json`, {
      body: {
        ticket: {
          comment: {
            body,
            public: false,
            ...(uploadTokens.length > 0 ? { uploads: uploadTokens } : {})
          }
        }
      }
    });
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = new URL(path, this.config.baseUrl);
    if (options.query) {
      for (const [key, value] of Object.entries(options.query)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }

    let lastError: unknown;
    for (let attempt = 1; attempt <= this.maxAttempts; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);

      try {
        const response = await fetch(url, {
          method,
          headers: this.buildHeaders({
            hasJsonBody: Boolean(options.body),
            contentType: options.contentType
          }),
          body: options.rawBody ?? (options.body ? JSON.stringify(options.body) : undefined),
          signal: controller.signal
        });

        const payload = await parseResponseBody(response);
        if (response.ok) {
          return payload as T;
        }

        const error = createZendeskApiError(response.status, payload);
        lastError = error;

        if (attempt < this.maxAttempts && isRetriableStatus(response.status)) {
          await delay(computeRetryDelay(attempt, response.headers.get("retry-after")));
          continue;
        }

        throw error;
      } catch (error) {
        lastError = error;

        if (isAbortError(error)) {
          throw new AppError("request_timeout", "Zendesk request timed out.", 504);
        }

        if (attempt < this.maxAttempts && isNetworkError(error)) {
          await delay(computeRetryDelay(attempt));
          continue;
        }

        if (error instanceof AppError) {
          throw error;
        }

        throw new AppError("network_error", "Failed to reach Zendesk.", 502, error);
      } finally {
        clearTimeout(timeout);
      }
    }

    if (lastError instanceof AppError) {
      throw lastError;
    }

    throw new AppError("zendesk_request_failed", "Zendesk request failed after retries.", 502, lastError);
  }

  private buildHeaders(options: { hasJsonBody: boolean; contentType?: string }): Headers {
    const headers = new Headers();
    headers.set("accept", "application/json");
    headers.set("authorization", this.authHeader);
    headers.set("user-agent", this.config.userAgent);

    if (options.contentType) {
      headers.set("content-type", options.contentType);
    } else if (options.hasJsonBody) {
      headers.set("content-type", "application/json");
    }

    return headers;
  }
}

function createZendeskApiError(status: number, payload: unknown): ZendeskApiError {
  const details = payload;
  const message = extractZendeskMessage(payload);

  switch (status) {
    case 401:
      return new ZendeskApiError("auth_failed", message || "Zendesk authentication failed.", status, details);
    case 403:
      return new ZendeskApiError("forbidden", message || "Zendesk request was forbidden.", status, details);
    case 404:
      return new ZendeskApiError("not_found", message || "Zendesk resource was not found.", status, details);
    case 429:
      return new ZendeskApiError("rate_limited", message || "Zendesk rate limit exceeded.", status, details);
    default:
      return new ZendeskApiError("zendesk_api_error", message || "Zendesk request failed.", status, details);
  }
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function extractZendeskMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const objectPayload = payload as Record<string, unknown>;
  const directMessage = objectPayload.description ?? objectPayload.error ?? objectPayload.message;
  if (typeof directMessage === "string" && directMessage.trim()) {
    return directMessage.trim();
  }

  const details = objectPayload.details;
  if (details && typeof details === "object") {
    const base = (details as Record<string, unknown>).base;
    if (Array.isArray(base) && base[0] && typeof base[0] === "string") {
      return base[0];
    }
  }

  return null;
}

function computeRetryDelay(attempt: number, retryAfterHeader: string | null = null): number {
  const retryAfterMs = parseRetryAfterMs(retryAfterHeader);
  if (retryAfterMs !== null) {
    return retryAfterMs;
  }

  return Math.min(2_000, 250 * 2 ** (attempt - 1));
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}
