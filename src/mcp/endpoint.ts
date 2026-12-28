import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { Shop } from "../shop/types.ts";
import { createRateLimit } from "./rate-limit.ts";
import { createToolServer } from "./tools.ts";

const MAX_BODY_BYTES = 16 * 1024;

function refuse(status: number, message: string, headers: Record<string, string> = {}): Response {
	return Response.json({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }, { status, headers });
}

/**
 * Whether a page of another site sent this. A browser names the page's origin on every POST; a
 * client outside a browser names none. The host is read as Next.js reads it for its own actions.
 */
function isForeign({ headers, url }: Request): boolean {
	const origin = headers.get("origin");
	if (origin === null) return false;
	const forwarded = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
	const host = forwarded || headers.get("host") || new URL(url).host;
	return URL.parse(origin)?.host !== host;
}

/** The last address in the list is the one our own proxy wrote; a caller can write the others. */
function addressOf({ headers }: Request): string {
	return headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "unknown";
}

function tokenOf({ headers }: Request): string | null {
	return /^Bearer (\S+)$/i.exec(headers.get("authorization") ?? "")?.[1] ?? null;
}

/** The body's text, or null for one over the limit, read no further than that. */
async function readBody({ body }: Request): Promise<string | null> {
	const chunks: Uint8Array[] = [];
	let size = 0;
	for await (const chunk of body ?? []) {
		size += chunk.byteLength;
		if (size > MAX_BODY_BYTES) return null;
		chunks.push(chunk);
	}
	return Buffer.concat(chunks).toString();
}

function parse(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}

export interface AnswerOptions {
	now?: () => Date;
	/** How many requests one address gets. */
	aMinute?: number;
}

/** Answers for a shop's tools over Streamable HTTP, with nothing of a customer's kept between two requests. */
export function createAnswer({ now = () => new Date(), aMinute = 60 }: AnswerOptions = {}) {
	const secondsToWait = createRateLimit(aMinute);

	return async function answer(request: Request, shop: Shop): Promise<Response> {
		if (isForeign(request)) return refuse(403, "Only this site's own pages may call this address");

		const wait = secondsToWait(addressOf(request));
		if (wait > 0) return refuse(429, "Too many requests", { "Retry-After": String(wait) });

		const body = await readBody(request);
		if (body === null) return refuse(413, "The request is too large");
		const message = parse(body);
		if (message === undefined) return refuse(400, "The request is not JSON");
		// A batch would put a hundred calls past the limit as one request; the protocol dropped it in 2025.
		if (Array.isArray(message)) return refuse(400, "Send one message at a time");

		// Both live for this request alone, so nothing of one customer's can reach another.
		const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
		await createToolServer({ shop, caller: { token: tokenOf(request) }, now }).connect(transport);
		return transport.handleRequest(request, { parsedBody: message });
	};
}

/** Serves the tools of one shop, the same for everybody. */
export function createEndpoint({ shop, ...options }: AnswerOptions & { shop: Shop }) {
	const answer = createAnswer(options);
	return (request: Request) => answer(request, shop);
}

/** For the methods of sessions and server streams, which a stateless endpoint has none of. */
export function onlyPost(): Response {
	return refuse(405, "Only POST is answered here", { Allow: "POST" });
}
