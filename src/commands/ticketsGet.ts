import type { ZendeskClient } from "../zendesk/client.js";
import { collectCommentUserIds, collectTicketUserIds, normalizeTicketDetail } from "../zendesk/normalize.js";
import type { TicketDetail } from "../zendesk/types.js";

export interface TicketGetOptions {
  ticketId: number;
  commentLimit: number;
  subdomain: string;
}

export async function ticketsGet(client: ZendeskClient, options: TicketGetOptions): Promise<TicketDetail> {
  const [ticketResponse, commentsResponse] = await Promise.all([
    client.getTicket(options.ticketId),
    client.getTicketComments(options.ticketId, options.commentLimit)
  ]);

  const userIds = [
    ...collectTicketUserIds([ticketResponse.ticket]),
    ...collectCommentUserIds(commentsResponse.comments)
  ];
  const users = await client.getUsers(userIds);

  return normalizeTicketDetail(ticketResponse.ticket, options.subdomain, users, commentsResponse.comments);
}
