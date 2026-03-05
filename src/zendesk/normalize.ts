import { AppError } from "./errors.js";
import type {
  RawZendeskAttachment,
  RawZendeskComment,
  RawZendeskTicket,
  RawZendeskUser,
  RawZendeskView,
  TicketAttachment,
  TicketComment,
  TicketDetail,
  TicketPerson,
  TicketSummary,
  ViewSummary,
  WhoAmI
} from "./types.js";

type UserLookup = Map<number, RawZendeskUser | null>;

export function buildTicketUrl(subdomain: string, ticketId: number): string {
  return `https://${subdomain}.zendesk.com/agent/tickets/${ticketId}`;
}

export function ensureTicketSearchQuery(query: string): string {
  const normalized = query.trim();
  if (!normalized) {
    throw new AppError("invalid_input", "Search query cannot be empty.", 400);
  }

  if (/(^|\s)type:ticket(?=\s|$)/i.test(normalized)) {
    return normalized;
  }

  return `type:ticket ${normalized}`;
}

export function normalizeWhoAmI(user: RawZendeskUser): WhoAmI {
  return {
    id: user.id,
    name: user.name,
    email: user.email ?? null,
    role: user.role ?? null
  };
}

export function normalizeView(view: RawZendeskView): ViewSummary {
  return {
    id: view.id,
    title: view.title,
    active: view.active ?? true,
    position: view.position ?? null
  };
}

export function normalizeTicketSummary(
  ticket: RawZendeskTicket,
  subdomain: string,
  users: UserLookup
): TicketSummary {
  return {
    id: ticket.id,
    subject: resolveTicketSubject(ticket),
    status: ticket.status ?? null,
    priority: ticket.priority ?? null,
    created_at: ticket.created_at,
    updated_at: ticket.updated_at,
    requester: normalizeTicketPerson(ticket.requester_id, users),
    assignee: normalizeTicketPerson(ticket.assignee_id, users),
    group_id: ticket.group_id ?? null,
    organization_id: ticket.organization_id ?? null,
    tags: Array.isArray(ticket.tags) ? ticket.tags : [],
    url: buildTicketUrl(subdomain, ticket.id)
  };
}

export function normalizeTicketComment(comment: RawZendeskComment, users: UserLookup): TicketComment {
  return {
    id: comment.id,
    author: normalizeTicketPerson(comment.author_id, users),
    created_at: comment.created_at,
    public: Boolean(comment.public),
    body_text: comment.plain_body?.trim() || comment.body?.trim() || "",
    attachments: (comment.attachments ?? []).map((attachment) => normalizeAttachment(attachment))
  };
}

export function normalizeTicketDetail(
  ticket: RawZendeskTicket,
  subdomain: string,
  users: UserLookup,
  comments: RawZendeskComment[]
): TicketDetail {
  return {
    ...normalizeTicketSummary(ticket, subdomain, users),
    description_text: ticket.description?.trim() || null,
    submitter: normalizeTicketPerson(ticket.submitter_id, users),
    comments: comments.map((comment) => normalizeTicketComment(comment, users))
  };
}

export function collectTicketUserIds(tickets: RawZendeskTicket[]): number[] {
  return uniqueIds(
    tickets.flatMap((ticket) => [ticket.requester_id, ticket.assignee_id, ticket.submitter_id])
  );
}

export function collectCommentUserIds(comments: RawZendeskComment[]): number[] {
  return uniqueIds(comments.map((comment) => comment.author_id));
}

function normalizeTicketPerson(userId: number | null | undefined, users: UserLookup): TicketPerson | null {
  if (!userId) {
    return null;
  }

  const user = users.get(userId) ?? null;
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email ?? null
  };
}

function resolveTicketSubject(ticket: RawZendeskTicket): string {
  return ticket.subject?.trim() || ticket.raw_subject?.trim() || "(no subject)";
}

function uniqueIds(values: Array<number | null | undefined>): number[] {
  return [
    ...new Set(
      values.filter((value): value is number => typeof value === "number" && Number.isInteger(value) && value > 0)
    )
  ];
}

function normalizeAttachment(attachment: RawZendeskAttachment): TicketAttachment {
  return {
    id: attachment.id,
    file_name: attachment.file_name ?? null,
    content_type: attachment.content_type ?? null,
    size: attachment.size ?? null
  };
}
