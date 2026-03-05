import type { ZendeskClient } from "../zendesk/client.js";
import { collectTicketUserIds, normalizeTicketSummary } from "../zendesk/normalize.js";
import type { RawZendeskTicket, TicketSummary } from "../zendesk/types.js";

export interface TicketContentCandidatesOptions {
  pageSize: number;
  pages: number;
  subdomain: string;
}

export interface TicketContentCandidatesResult {
  profiles: Array<{
    label: string;
    query: string;
    pages: number;
    matches: number;
  }>;
  tickets: TicketContentCandidate[];
  meta: {
    scanned_queries: number;
    unique_candidates: number;
  };
}

export interface TicketContentCandidate extends TicketSummary {
  matched_profiles: string[];
  matched_queries: string[];
  signal_score: number;
}

interface DiscoveryProfile {
  label: string;
  query: string;
}

interface CandidateAccumulator {
  ticket: RawZendeskTicket;
  matchedProfiles: Set<string>;
  matchedQueries: Set<string>;
}

const CONTENT_DISCOVERY_PROFILES: DiscoveryProfile[] = [
  { label: "nuxt-blog", query: "type:ticket blog nuxt status<solved" },
  { label: "nuxt-update", query: "type:ticket nuxt update status<solved" },
  { label: "site-copy", query: "type:ticket \"site copy\" nuxt status<solved" },
  { label: "website-updates", query: "type:ticket \"website updates\" status<solved" },
  { label: "website-changes", query: "type:ticket \"changes to the website\" status<solved" },
  { label: "events-content", query: "type:ticket \"current events\" status<solved" },
  { label: "office-hours", query: "type:ticket \"office hours\" website status<solved" }
];

export async function ticketsContentCandidates(
  client: ZendeskClient,
  options: TicketContentCandidatesOptions
): Promise<TicketContentCandidatesResult> {
  const seen = new Map<number, CandidateAccumulator>();
  const profiles: TicketContentCandidatesResult["profiles"] = [];

  for (const profile of CONTENT_DISCOVERY_PROFILES) {
    let matches = 0;

    for (let page = 1; page <= options.pages; page += 1) {
      const response = await client.searchTickets(profile.query, options.pageSize, page);
      const tickets = response.results ?? [];
      matches += tickets.length;

      for (const ticket of tickets) {
        const existing = seen.get(ticket.id);
        if (existing) {
          existing.matchedProfiles.add(profile.label);
          existing.matchedQueries.add(profile.query);
          continue;
        }

        seen.set(ticket.id, {
          ticket,
          matchedProfiles: new Set([profile.label]),
          matchedQueries: new Set([profile.query])
        });
      }

      if (!response.next_page) {
        break;
      }
    }

    profiles.push({
      label: profile.label,
      query: profile.query,
      pages: options.pages,
      matches
    });
  }

  const users = await client.getUsers(collectTicketUserIds(Array.from(seen.values()).map((entry) => entry.ticket)));
  const tickets = Array.from(seen.values())
    .map((entry) => buildCandidate(entry, options.subdomain, users))
    .sort(compareCandidates);

  return {
    profiles,
    tickets,
    meta: {
      scanned_queries: CONTENT_DISCOVERY_PROFILES.length,
      unique_candidates: tickets.length
    }
  };
}

export function scoreCandidate(ticket: RawZendeskTicket, matchedProfiles: string[]): number {
  let score = matchedProfiles.length * 2;
  const tags = ticket.tags ?? [];
  const subject = `${ticket.subject ?? ""} ${ticket.raw_subject ?? ""}`.toLowerCase();

  if (tags.includes("nuxt")) {
    score += 3;
  }
  if (tags.includes("blog")) {
    score += 3;
  }
  if (tags.includes("update")) {
    score += 2;
  }
  if (matchesAny(subject, ["website", "copy", "blog", "event", "update"])) {
    score += 2;
  }
  if (matchesAny(subject, ["office hours", "photo", "photos", "testimonies", "testimonials"])) {
    score += 1;
  }

  return score;
}

function buildCandidate(
  entry: CandidateAccumulator,
  subdomain: string,
  users: Awaited<ReturnType<ZendeskClient["getUsers"]>>
): TicketContentCandidate {
  const matchedProfiles = Array.from(entry.matchedProfiles).sort();
  const matchedQueries = Array.from(entry.matchedQueries).sort();

  return {
    ...normalizeTicketSummary(entry.ticket, subdomain, users),
    matched_profiles: matchedProfiles,
    matched_queries: matchedQueries,
    signal_score: scoreCandidate(entry.ticket, matchedProfiles)
  };
}

function compareCandidates(a: TicketContentCandidate, b: TicketContentCandidate): number {
  if (b.signal_score !== a.signal_score) {
    return b.signal_score - a.signal_score;
  }

  return Date.parse(b.updated_at) - Date.parse(a.updated_at);
}

function matchesAny(subject: string, terms: string[]): boolean {
  return terms.some((term) => subject.includes(term));
}
