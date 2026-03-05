import { describe, expect, it } from "vitest";

import { parseConfigFromEnv } from "../config.js";

describe("parseConfigFromEnv", () => {
  it("applies defaults and normalizes the subdomain", () => {
    const config = parseConfigFromEnv(
      {
        ZENDESK_SUBDOMAIN: "https://acme.zendesk.com",
        ZENDESK_EMAIL: "agent@example.com",
        ZENDESK_API_TOKEN: "secret"
      },
      {
        json: true
      }
    );

    expect(config.subdomain).toBe("acme");
    expect(config.baseUrl).toBe("https://acme.zendesk.com");
    expect(config.timeoutMs).toBe(15000);
    expect(config.pageSize).toBe(25);
    expect(config.json).toBe(true);
  });

  it("fails when required Zendesk env vars are missing", () => {
    expect(() =>
      parseConfigFromEnv(
        {
          ZENDESK_SUBDOMAIN: "acme",
          ZENDESK_API_TOKEN: "secret"
        },
        {
          json: false
        }
      )
    ).toThrowError(/required/i);
  });
});
