import type { ZendeskClient } from "../zendesk/client.js";
import { collectTicketUserIds, ensureTicketSearchQuery, normalizeTicketSummary } from "../zendesk/normalize.js";
import type { PaginationMeta, TicketSummary } from "../zendesk/types.js";

export interface TicketSearchOptions {
  query: string;
  page: number;
  pageSize: number;
  subdomain: string;
}

export interface TicketSearchResult {
  query: string;
  tickets: TicketSummary[];
  meta: PaginationMeta;
}

export async function ticketsSearch(client: ZendeskClient, options: TicketSearchOptions): Promise<TicketSearchResult> {
  const query = ensureTicketSearchQuery(options.query);
  const response = await client.searchTickets(query, options.pageSize, options.page);
  const users = await client.getUsers(collectTicketUserIds(response.results));

  return {
    query,
    tickets: response.results.map((ticket) => normalizeTicketSummary(ticket, options.subdomain, users)),
    meta: {
      page: options.page,
      page_size: options.pageSize,
      count: response.count ?? null,
      next_page: response.next_page ?? null,
      previous_page: response.previous_page ?? null
    }
  };
}
