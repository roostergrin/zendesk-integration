import { describe, expect, it } from "vitest";

import { scoreCandidate } from "../commands/ticketsContentCandidates.js";
import type { RawZendeskTicket } from "../zendesk/types.js";

describe("scoreCandidate", () => {
  it("scores explicit nuxt blog content tickets higher than generic website updates", () => {
    const blogTicket: RawZendeskTicket = {
      id: 1,
      subject: "Blog event update",
      created_at: "2026-03-03T00:00:00Z",
      updated_at: "2026-03-03T00:00:00Z",
      tags: ["nuxt", "blog"]
    };

    const genericTicket: RawZendeskTicket = {
      id: 2,
      subject: "Beaverton Kids Pediatric Dentistry",
      created_at: "2026-03-03T00:00:00Z",
      updated_at: "2026-03-03T00:00:00Z",
      tags: []
    };

    expect(scoreCandidate(blogTicket, ["nuxt-blog", "events-content"])).toBeGreaterThan(
      scoreCandidate(genericTicket, ["website-changes", "office-hours"])
    );
  });

  it("still gives a useful score to content tickets missing the nuxt tag", () => {
    const ticket: RawZendeskTicket = {
      id: 3,
      subject: "Please make the following changes to the website office hours",
      created_at: "2026-03-03T00:00:00Z",
      updated_at: "2026-03-03T00:00:00Z",
      tags: []
    };

    expect(scoreCandidate(ticket, ["website-changes", "office-hours"])).toBeGreaterThan(0);
  });
});
