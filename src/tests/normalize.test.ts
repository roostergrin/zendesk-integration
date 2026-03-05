import { describe, expect, it } from "vitest";

import { buildTicketUrl, ensureTicketSearchQuery, normalizeTicketSummary } from "../zendesk/normalize.js";
import type { RawZendeskTicket } from "../zendesk/types.js";

describe("normalize helpers", () => {
  it("prefixes ticket searches when type:ticket is missing", () => {
    expect(ensureTicketSearchQuery("status:open tags:billing")).toBe("type:ticket status:open tags:billing");
    expect(ensureTicketSearchQuery("type:ticket status:open")).toBe("type:ticket status:open");
  });

  it("builds the direct Zendesk agent ticket URL", () => {
    expect(buildTicketUrl("acme", 12345)).toBe("https://acme.zendesk.com/agent/tickets/12345");
  });

  it("handles missing requester and assignee cleanly", () => {
    const ticket: RawZendeskTicket = {
      id: 101,
      subject: "Printer is on fire",
      status: "open",
      priority: "high",
      created_at: "2026-03-03T12:00:00Z",
      updated_at: "2026-03-03T12:05:00Z",
      requester_id: null,
      assignee_id: null,
      submitter_id: null,
      group_id: null,
      organization_id: null,
      tags: ["urgent"]
    };

    const normalized = normalizeTicketSummary(ticket, "acme", new Map());
    expect(normalized.requester).toBeNull();
    expect(normalized.assignee).toBeNull();
    expect(normalized.subject).toBe("Printer is on fire");
    expect(normalized.tags).toEqual(["urgent"]);
  });
});
