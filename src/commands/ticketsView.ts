import type { ZendeskClient } from "../zendesk/client.js";
import { collectTicketUserIds, normalizeTicketSummary } from "../zendesk/normalize.js";
import type { PaginationMeta, TicketSummary } from "../zendesk/types.js";

export interface TicketViewOptions {
  viewId: number;
  page: number;
  pageSize: number;
  subdomain: string;
}

export interface TicketViewResult {
  tickets: TicketSummary[];
  meta: PaginationMeta;
}

export async function ticketsView(client: ZendeskClient, options: TicketViewOptions): Promise<TicketViewResult> {
  const response = await client.listViewTickets(options.viewId, options.pageSize, options.page);
  const users = await client.getUsers(collectTicketUserIds(response.tickets));

  return {
    tickets: response.tickets.map((ticket) => normalizeTicketSummary(ticket, options.subdomain, users)),
    meta: {
      page: options.page,
      page_size: options.pageSize,
      count: response.count ?? null,
      next_page: response.next_page ?? null,
      previous_page: response.previous_page ?? null
    }
  };
}
