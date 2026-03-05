import { ZodError } from "zod";

export interface SerializedError {
  code: string;
  message: string;
  status: number;
}

export class AppError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly details?: unknown;

  public constructor(code: string, message: string, status = 500, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class ZendeskApiError extends AppError {
  public constructor(code: string, message: string, status: number, details?: unknown) {
    super(code, message, status, details);
    this.name = "ZendeskApiError";
  }
}

export function mapError(error: unknown): SerializedError {
  if (error instanceof AppError) {
    return {
      code: error.code,
      message: error.message,
      status: error.status
    };
  }

  if (error instanceof ZodError) {
    return {
      code: "invalid_input",
      message: error.issues.map((issue) => issue.message).join("; "),
      status: 400
    };
  }

  if (error instanceof Error) {
    return {
      code: "unexpected_error",
      message: error.message,
      status: 500
    };
  }

  return {
    code: "unexpected_error",
    message: "An unknown error occurred.",
    status: 500
  };
}

export function parseRetryAfterMs(retryAfterHeader: string | null): number | null {
  if (!retryAfterHeader) {
    return null;
  }

  const seconds = Number(retryAfterHeader);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.round(seconds * 1000);
  }

  const retryDate = Date.parse(retryAfterHeader);
  if (Number.isNaN(retryDate)) {
    return null;
  }

  return Math.max(0, retryDate - Date.now());
}

export function isRetriableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status < 600);
}

export function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError;
}

export async function delay(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}
