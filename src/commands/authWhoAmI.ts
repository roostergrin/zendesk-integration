import { normalizeWhoAmI } from "../zendesk/normalize.js";
import type { ZendeskClient } from "../zendesk/client.js";
import type { WhoAmI } from "../zendesk/types.js";

export async function authWhoAmI(client: ZendeskClient): Promise<WhoAmI> {
  const user = await client.getCurrentUser();
  return normalizeWhoAmI(user);
}
