import type { ZendeskClient } from "../zendesk/client.js";
import { normalizeView } from "../zendesk/normalize.js";
import type { PaginationMeta, ViewSummary } from "../zendesk/types.js";

export interface ViewListOptions {
  page: number;
  pageSize: number;
}

export interface ViewListResult {
  views: ViewSummary[];
  meta: PaginationMeta;
}

export async function ticketsViews(client: ZendeskClient, options: ViewListOptions): Promise<ViewListResult> {
  const response = await client.listViews(options.pageSize, options.page);

  return {
    views: response.views.map((view) => normalizeView(view)),
    meta: {
      page: options.page,
      page_size: options.pageSize,
      count: response.count ?? null,
      next_page: response.next_page ?? null,
      previous_page: response.previous_page ?? null
    }
  };
}
