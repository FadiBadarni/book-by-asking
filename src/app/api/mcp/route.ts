import { createEndpoint, onlyPost } from "../../../mcp/endpoint.ts";
import { shop } from "../../../shop/index.ts";

/** One booking takes about 8 requests, and an office or a mobile network can share one address. */
export const POST = createEndpoint({ shop, aMinute: 240 });
export const GET = onlyPost;
export const DELETE = onlyPost;
