import { afterEach, describe, expect, it, vi } from "vitest";

import { ZendeskClient } from "../zendesk/client.js";

describe("ZendeskClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("retries a rate-limited request and then succeeds", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock
      .mockResolvedValueOnce(jsonResponse(429, { error: "slow down" }, "0"))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          user: {
            id: 7,
            name: "Agent Smith",
            email: "agent@example.com",
            role: "agent"
          }
        })
      );

    const client = createClient();
    const user = await client.getCurrentUser();

    expect(user.id).toBe(7);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("posts internal notes as non-public comments", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, {
        ticket: {
          id: 55,
          updated_at: "2026-03-03T12:00:00Z"
        }
      })
    );

    const client = createClient();
    const result = await client.postInternalNote(55, "Internal only");

    expect(result.ticket.id).toBe(55);
    const [, requestInit] = fetchMock.mock.calls[0] ?? [];
    expect(JSON.parse(String(requestInit?.body))).toEqual({
      ticket: {
        comment: {
          body: "Internal only",
          public: false
        }
      }
    });
  });

  it("uploads binary attachments with the provided filename", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValueOnce(
      jsonResponse(201, {
        upload: {
          token: "upload-token",
          attachment: {
            id: 9,
            file_name: "shot.png",
            content_type: "image/png",
            size: 123
          }
        }
      })
    );

    const client = createClient();
    const upload = await client.uploadFile("shot.png", "image/png", new Uint8Array([1, 2, 3]));

    expect(upload.token).toBe("upload-token");
    const [requestUrl, requestInit] = fetchMock.mock.calls[0] ?? [];
    expect(String(requestUrl)).toContain("/api/v2/uploads.json?filename=shot.png");
    expect(requestInit?.headers).toBeDefined();
  });
});

function createClient(): ZendeskClient {
  return new ZendeskClient({
    baseUrl: "https://acme.zendesk.com",
    email: "agent@example.com",
    apiToken: "secret",
    timeoutMs: 5000,
    userAgent: "zendesk-agent-cli/test"
  });
}

function jsonResponse(status: number, payload: unknown, retryAfter: string | null = null): Response {
  const headers = new Headers();
  if (retryAfter !== null) {
    headers.set("retry-after", retryAfter);
  }

  return {
    ok: status >= 200 && status < 300,
    status,
    headers,
    text: async () => JSON.stringify(payload)
  } as Response;
}
