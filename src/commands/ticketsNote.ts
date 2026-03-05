import { readFile } from "node:fs/promises";
import { basename } from "node:path";

import type { ZendeskClient } from "../zendesk/client.js";
import { buildTicketUrl } from "../zendesk/normalize.js";
import { AppError } from "../zendesk/errors.js";

export interface TicketNoteOptions {
  ticketId: number;
  body: string;
  subdomain: string;
  filePaths: string[];
}

export interface TicketNoteResult {
  ticket_id: number;
  updated_at: string;
  url: string;
  note: {
    public: false;
    body_text: string;
    attachments: Array<{
      file_name: string;
      content_type: string;
      size: number;
    }>;
  };
  message: string;
}

export async function ticketsNote(client: ZendeskClient, options: TicketNoteOptions): Promise<TicketNoteResult> {
  const body = normalizeNoteBody(options.body);
  const uploads = await Promise.all(options.filePaths.map((filePath) => uploadAttachment(client, filePath)));
  const response = await client.postInternalNote(
    options.ticketId,
    body,
    uploads.map((upload) => upload.token)
  );

  return {
    ticket_id: response.ticket.id,
    updated_at: response.ticket.updated_at,
    url: buildTicketUrl(options.subdomain, response.ticket.id),
    note: {
      public: false,
      body_text: body,
      attachments: uploads.map((upload) => ({
        file_name: upload.attachment.file_name ?? upload.fileName,
        content_type: upload.attachment.content_type ?? upload.contentType,
        size: upload.attachment.size ?? upload.size
      }))
    },
    message: `Posted internal note to ticket #${response.ticket.id}.`
  };
}

export function normalizeNoteBody(body: string): string {
  const normalized = body.trim();
  if (!normalized) {
    throw new AppError("invalid_input", "Internal note body cannot be empty.", 400);
  }

  return normalized;
}

async function uploadAttachment(client: ZendeskClient, filePath: string): Promise<UploadedAttachment> {
  const normalized = filePath.trim();
  if (!normalized) {
    throw new AppError("invalid_input", "Attachment path cannot be empty.", 400);
  }

  const data = await readFile(normalized).catch((error) => {
    throw new AppError("file_read_failed", `Unable to read attachment: ${normalized}`, 400, error);
  });
  const fileName = basename(normalized);
  const contentType = detectContentType(fileName);
  const upload = await client.uploadFile(fileName, contentType, data);

  return {
    fileName,
    contentType,
    size: data.byteLength,
    ...upload
  };
}

function detectContentType(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".png")) {
    return "image/png";
  }
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  if (lower.endsWith(".gif")) {
    return "image/gif";
  }
  if (lower.endsWith(".webp")) {
    return "image/webp";
  }
  if (lower.endsWith(".pdf")) {
    return "application/pdf";
  }

  return "application/octet-stream";
}

interface UploadedAttachment {
  token: string;
  attachment: {
    file_name?: string | null;
    content_type?: string | null;
    size?: number | null;
  };
  fileName: string;
  contentType: string;
  size: number;
}
