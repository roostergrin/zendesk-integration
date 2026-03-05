export interface RawZendeskUser {
  id: number;
  name: string;
  email?: string | null;
  role?: string | null;
  active?: boolean;
}

export interface RawZendeskView {
  id: number;
  title: string;
  active?: boolean;
  position?: number;
}

export interface RawZendeskTicket {
  id: number;
  subject?: string | null;
  raw_subject?: string | null;
  description?: string | null;
  status?: string | null;
  priority?: string | null;
  type?: string | null;
  created_at: string;
  updated_at: string;
  requester_id?: number | null;
  submitter_id?: number | null;
  assignee_id?: number | null;
  group_id?: number | null;
  organization_id?: number | null;
  tags?: string[];
}

export interface RawZendeskComment {
  id: number;
  author_id?: number | null;
  created_at: string;
  public: boolean;
  body?: string | null;
  plain_body?: string | null;
  html_body?: string | null;
  attachments?: RawZendeskAttachment[];
}

export interface RawZendeskAttachment {
  id: number;
  file_name?: string | null;
  content_type?: string | null;
  size?: number | null;
}

export interface ZendeskUploadResponse {
  upload: {
    token: string;
    attachment: RawZendeskAttachment;
  };
}

export interface ZendeskUserResponse {
  user: RawZendeskUser;
}

export interface ZendeskViewListResponse {
  views: RawZendeskView[];
  count?: number;
  next_page?: string | null;
  previous_page?: string | null;
}

export interface ZendeskTicketListResponse {
  tickets: RawZendeskTicket[];
  count?: number;
  next_page?: string | null;
  previous_page?: string | null;
}

export interface ZendeskSearchResponse {
  results: RawZendeskTicket[];
  count?: number;
  next_page?: string | null;
  previous_page?: string | null;
}

export interface ZendeskTicketResponse {
  ticket: RawZendeskTicket;
}

export interface ZendeskCommentsResponse {
  comments: RawZendeskComment[];
  count?: number;
  next_page?: string | null;
  previous_page?: string | null;
}

export interface TicketPerson {
  id: number;
  name: string;
  email: string | null;
}

export interface WhoAmI {
  id: number;
  name: string;
  email: string | null;
  role: string | null;
}

export interface TicketSummary {
  id: number;
  subject: string;
  status: string | null;
  priority: string | null;
  created_at: string;
  updated_at: string;
  requester: TicketPerson | null;
  assignee: TicketPerson | null;
  group_id: number | null;
  organization_id: number | null;
  tags: string[];
  url: string;
}

export interface TicketComment {
  id: number;
  author: TicketPerson | null;
  created_at: string;
  public: boolean;
  body_text: string;
  attachments: TicketAttachment[];
}

export interface TicketDetail extends TicketSummary {
  description_text: string | null;
  submitter: TicketPerson | null;
  comments: TicketComment[];
}

export interface TicketAttachment {
  id: number;
  file_name: string | null;
  content_type: string | null;
  size: number | null;
}

export interface ViewSummary {
  id: number;
  title: string;
  active: boolean;
  position: number | null;
}

export interface PaginationMeta {
  page: number;
  page_size: number;
  count: number | null;
  next_page: string | null;
  previous_page: string | null;
}
