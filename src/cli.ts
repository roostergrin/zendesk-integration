#!/usr/bin/env node

import { Command } from "commander";

import { authWhoAmI } from "./commands/authWhoAmI.js";
import { ticketsContentCandidates } from "./commands/ticketsContentCandidates.js";
import { ticketsGet } from "./commands/ticketsGet.js";
import { ticketsMine } from "./commands/ticketsMine.js";
import { ticketsNote } from "./commands/ticketsNote.js";
import { ticketsSearch } from "./commands/ticketsSearch.js";
import { ticketsView } from "./commands/ticketsView.js";
import { ticketsViews } from "./commands/ticketsViews.js";
import { loadConfig } from "./config.js";
import { ZendeskClient } from "./zendesk/client.js";
import { AppError, mapError } from "./zendesk/errors.js";

interface GlobalOptions {
  json?: boolean;
  timeout?: number;
  pageSize?: number;
}

interface NoteCommandOptions {
  body: string;
  file: string[];
}

interface ContentCandidatesCommandOptions {
  pages: number;
}

const program = new Command();

program
  .name("zendesk-agent")
  .description("Zendesk ticket CLI for local agent workflows.")
  .showHelpAfterError()
  .option("--json", "Output machine-readable JSON")
  .option("--timeout <ms>", "Request timeout in milliseconds", parsePositiveInteger)
  .option("--page-size <n>", "Page size for list/search commands", parsePositiveInteger);

const auth = program.command("auth").description("Authentication and identity helpers.");
auth.command("whoami").description("Show the authenticated Zendesk user.").action(() => {
  return run(async () => {
    const { client } = buildRuntime();
    return authWhoAmI(client);
  });
});

const tickets = program.command("tickets").description("Zendesk ticket commands.");

tickets
  .command("mine")
  .description("List tickets assigned to the authenticated user.")
  .option("--page <n>", "Page number", parsePositiveInteger, 1)
  .action((options: { page: number }) => {
    return run(async () => {
      const { client, config } = buildRuntime();
      return ticketsMine(client, {
        page: options.page,
        pageSize: config.pageSize,
        subdomain: config.subdomain
      });
    });
  });

tickets
  .command("views")
  .description("List available Zendesk views.")
  .option("--page <n>", "Page number", parsePositiveInteger, 1)
  .action((options: { page: number }) => {
    return run(async () => {
      const { client, config } = buildRuntime();
      return ticketsViews(client, {
        page: options.page,
        pageSize: config.pageSize
      });
    });
  });

tickets
  .command("view")
  .description("List tickets in a specific Zendesk view.")
  .argument("<viewId>", "Zendesk view ID", parsePositiveInteger)
  .option("--page <n>", "Page number", parsePositiveInteger, 1)
  .action((viewId: number, options: { page: number }) => {
    return run(async () => {
      const { client, config } = buildRuntime();
      return ticketsView(client, {
        viewId,
        page: options.page,
        pageSize: config.pageSize,
        subdomain: config.subdomain
      });
    });
  });

tickets
  .command("search")
  .description("Search Zendesk tickets with Zendesk query syntax.")
  .requiredOption("--query <query>", "Zendesk search query")
  .option("--page <n>", "Page number", parsePositiveInteger, 1)
  .action((options: { query: string; page: number }) => {
    return run(async () => {
      const { client, config } = buildRuntime();
      return ticketsSearch(client, {
        query: options.query,
        page: options.page,
        pageSize: config.pageSize,
        subdomain: config.subdomain
      });
    });
  });

tickets
  .command("content-candidates")
  .description("Discover likely website/content-update tickets across broader search profiles.")
  .option("--pages <n>", "How many result pages to scan per search profile", parsePositiveInteger, 2)
  .action((options: ContentCandidatesCommandOptions) => {
    return run(async () => {
      const { client, config } = buildRuntime();
      return ticketsContentCandidates(client, {
        pageSize: config.pageSize,
        pages: options.pages,
        subdomain: config.subdomain
      });
    });
  });

tickets
  .command("get")
  .description("Show a single Zendesk ticket and recent comments.")
  .argument("<ticketId>", "Zendesk ticket ID", parsePositiveInteger)
  .option("--comments <n>", "Maximum comments to return", parsePositiveInteger, 50)
  .action((ticketId: number, options: { comments: number }) => {
    return run(async () => {
      const { client, config } = buildRuntime();
      return ticketsGet(client, {
        ticketId,
        commentLimit: options.comments,
        subdomain: config.subdomain
      });
    });
  });

tickets
  .command("note")
  .description("Post a private internal note to a ticket.")
  .argument("<ticketId>", "Zendesk ticket ID", parsePositiveInteger)
  .requiredOption("--body <body>", "Internal note body")
  .option("--file <path>", "Attachment file path. Repeat to attach multiple files.", collectValues, [])
  .action((ticketId: number, options: NoteCommandOptions) => {
    return run(async () => {
      const { client, config } = buildRuntime();
      return ticketsNote(client, {
        ticketId,
        body: options.body,
        subdomain: config.subdomain,
        filePaths: options.file ?? []
      });
    });
  });

await program.parseAsync(process.argv);

async function run<T>(action: () => Promise<T>): Promise<void> {
  const globalOptions = program.opts<GlobalOptions>();

  try {
    const data = await action();
    if (globalOptions.json) {
      console.log(JSON.stringify({ ok: true, data }, null, 2));
      return;
    }

    console.log(JSON.stringify(data, null, 2));
  } catch (error) {
    const serialized = mapError(error);
    if (globalOptions.json) {
      console.error(JSON.stringify({ ok: false, error: serialized }, null, 2));
      process.exitCode = 1;
      return;
    }

    console.error(`Error [${serialized.code}]: ${serialized.message}`);
    process.exitCode = 1;
  }
}

function buildRuntime(): { client: ZendeskClient; config: ReturnType<typeof loadConfig> } {
  const options = program.opts<GlobalOptions>();
  const config = loadConfig({
    json: Boolean(options.json),
    timeoutMs: options.timeout,
    pageSize: options.pageSize
  });

  return {
    client: new ZendeskClient({
      baseUrl: config.baseUrl,
      email: config.email,
      apiToken: config.apiToken,
      timeoutMs: config.timeoutMs,
      userAgent: config.userAgent
    }),
    config
  };
}

function parsePositiveInteger(value: string): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError("invalid_input", `Expected a positive integer but received "${value}".`, 400);
  }

  return parsed;
}

function collectValues(value: string, previous: string[]): string[] {
  return [...previous, value];
}
