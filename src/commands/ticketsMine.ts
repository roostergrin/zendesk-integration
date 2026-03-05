import type { ZendeskClient } from "../zendesk/client.js";
import { collectTicketUserIds, normalizeTicketSummary } from "../zendesk/normalize.js";
import type { PaginationMeta, TicketSummary } from "../zendesk/types.js";

export interface TicketListOptions {
  page: number;
  pageSize: number;
  subdomain: string;
}

export interface TicketListResult {
  tickets: TicketSummary[];
  meta: PaginationMeta;
}

export async function ticketsMine(client: ZendeskClient, options: TicketListOptions): Promise<TicketListResult> {
  const me = await client.getCurrentUser();
  const response = await client.listAssignedTickets(me.id, options.pageSize, options.page);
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
