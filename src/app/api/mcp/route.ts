import { createEndpoint, onlyPost } from "../../../mcp/endpoint.ts";
import { shop } from "../../../shop/index.ts";

/** One booking takes about 8 requests, and an office or a mobile network can share one address. */
const answer = createEndpoint({ shop, aMinute: 240 });

/** Prints each call before it is answered, so that what a real model asked for can be read. */
async function printing(request: Request): Promise<Response> {
	const message = await request
		.clone()
		.json()
		.catch(() => null);
	if (message?.method === "tools/call")
		console.info("[shop]", message.params?.name, JSON.stringify(message.params?.arguments));
	return answer(request);
}

export const POST = process.env.NODE_ENV === "development" ? printing : answer;
export const GET = onlyPost;
export const DELETE = onlyPost;
