import { clientOf, isFromWeb } from "./caller.ts";
import { STATUS } from "./errors.ts";

export interface Env {
  WEB_SECRET?: string;
  BACKEND_ORIGIN?: string;
  FLOOD: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

const refuse = (code: keyof typeof STATUS, message: string) => Response.json({ error: { code, message } }, { status: STATUS[code] });

export default {
  async fetch(request: Request, { WEB_SECRET, BACKEND_ORIGIN, FLOOD }: Env): Promise<Response> {
    const target = URL.parse(BACKEND_ORIGIN ?? "");
    if (!WEB_SECRET || !target) return refuse("CONFIG_MISSING", "This is not available right now. Try again later.");
    if (!isFromWeb(request.headers, WEB_SECRET)) return refuse("NOT_ALLOWED", "Use the Keepsies website.");
    const { success } = await FLOOD.limit({ key: clientOf(request.headers) });
    if (!success) return refuse("TOO_MANY_REQUESTS", "Too many requests. Try again in 1 minute.");
    ({ pathname: target.pathname, search: target.search } = new URL(request.url));
    return fetch(new Request(target, request)).catch(() => refuse("UNAVAILABLE", "This is not available right now. Try again."));
  },
};
