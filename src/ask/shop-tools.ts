import { McpToolSource, type ToolSource } from "@tensorpass/aiconnect";
import type { Hours } from "../mcp/hours.ts";
import type { ToolAnswer } from "../mcp/results.ts";
import type { LocalDay } from "../shop/types.ts";
import type { Heard } from "./heard.ts";

/** What a search asks for. The model fills it from a sentence, the page from a tap. */
export interface Search extends Hours {
	services: string[];
	days?: LocalDay[];
}

/**
 * All the customer's model is offered. Cancelling and reading a booking stay with the page's own
 * buttons, so a sentence can never do them.
 */
const FOR_THE_MODEL: ReadonlySet<string> = new Set(["find_times", "book_time"]);

/** A tool's answer, or null for text that is not one, such as an error the kit wrote. */
export function readAnswer(result: unknown): ToolAnswer | null {
	if (typeof result !== "string") return null;
	try {
		const answer: unknown = JSON.parse(result);
		return typeof answer === "object" && answer !== null && "kind" in answer ? (answer as ToolAnswer) : null;
	} catch {
		return null;
	}
}

/** The search a call to find_times made, and the words it quoted for it. */
export function readSearch(args: Record<string, unknown>): { search: Search; heard: Heard } {
	const { heard, ...search } = args as unknown as Search & { heard?: Heard };
	return { search, heard: heard ?? {} };
}

export interface ShopTools {
	forModel: ToolSource;
	/** Calls a tool from the page, with no model in between. Throws when the shop cannot be reached. */
	call(name: string, args: Record<string, unknown>): Promise<ToolAnswer>;
	/** To be told of every sign in and sign out, which change the tools a customer has. */
	customerChanged(): void;
}

/** The shop's tools, with the customer's token on each request, where no model can read it. */
export function createShopTools(token: () => string | null): ShopTools {
	const source = new McpToolSource("/api/mcp", "booking-page", {
		fetch: (url, init) => {
			const headers = new Headers(init?.headers);
			const mine = token();
			if (mine) headers.set("authorization", `Bearer ${mine}`);
			return fetch(url, { ...init, headers });
		},
	});
	return {
		forModel: {
			listTools: async (options) =>
				(await source.listTools(options)).filter(({ name }) => FOR_THE_MODEL.has(name)),
			callTool: (name, args, options) => source.callTool(name, args, options),
			resume: (name, callId, options) => source.resume(name, callId, options),
		},
		call: async (name, args) => {
			const answer = readAnswer(await source.callTool(name, args));
			if (!answer) throw new Error(`${name} gave no answer the page can read`);
			return answer;
		},
		customerChanged: () => source.authorizationChanged(),
	};
}
