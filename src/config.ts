import { config as loadDotEnv } from "dotenv";
import { z } from "zod";

import { AppError } from "./zendesk/errors.js";

loadDotEnv();

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const DEFAULT_USER_AGENT = "zendesk-agent-cli/1.0.0";

const EnvSchema = z.object({
  ZENDESK_SUBDOMAIN: z.string().trim().min(1, "ZENDESK_SUBDOMAIN is required."),
  ZENDESK_EMAIL: z.string().trim().email("ZENDESK_EMAIL must be a valid email address."),
  ZENDESK_API_TOKEN: z.string().trim().min(1, "ZENDESK_API_TOKEN is required."),
  ZENDESK_TIMEOUT_MS: z.coerce.number().int().positive().optional(),
  ZENDESK_USER_AGENT: z.string().trim().min(1).optional()
});

export interface CliOverrides {
  json: boolean;
  timeoutMs?: number;
  pageSize?: number;
}

export interface AppConfig {
  subdomain: string;
  email: string;
  apiToken: string;
  baseUrl: string;
  timeoutMs: number;
  pageSize: number;
  userAgent: string;
  json: boolean;
}

export function loadConfig(overrides: CliOverrides): AppConfig {
  return parseConfigFromEnv(process.env, overrides);
}

export function parseConfigFromEnv(env: NodeJS.ProcessEnv, overrides: CliOverrides): AppConfig {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new AppError("invalid_config", message, 500);
  }

  const subdomain = normalizeSubdomain(parsed.data.ZENDESK_SUBDOMAIN);
  if (!subdomain) {
    throw new AppError("invalid_config", "ZENDESK_SUBDOMAIN must contain a valid Zendesk subdomain.", 500);
  }

  const timeoutMs = overrides.timeoutMs ?? parsed.data.ZENDESK_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
    throw new AppError("invalid_input", "--timeout must be a positive integer.", 400);
  }

  const pageSize = overrides.pageSize ?? DEFAULT_PAGE_SIZE;
  if (!Number.isInteger(pageSize) || pageSize <= 0 || pageSize > MAX_PAGE_SIZE) {
    throw new AppError("invalid_input", `--page-size must be between 1 and ${MAX_PAGE_SIZE}.`, 400);
  }

  return {
    subdomain,
    email: parsed.data.ZENDESK_EMAIL,
    apiToken: parsed.data.ZENDESK_API_TOKEN,
    baseUrl: `https://${subdomain}.zendesk.com`,
    timeoutMs,
    pageSize,
    userAgent: parsed.data.ZENDESK_USER_AGENT ?? DEFAULT_USER_AGENT,
    json: overrides.json
  };
}

function normalizeSubdomain(value: string): string {
  const trimmed = value.trim();
  const withoutProtocol = trimmed.replace(/^https?:\/\//i, "");
  const withoutPath = withoutProtocol.split("/")[0] ?? "";
  const withoutDomain = withoutPath.replace(/\.zendesk\.com$/i, "");

  return withoutDomain.trim();
}
