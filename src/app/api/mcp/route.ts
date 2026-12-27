import { createEndpoint, onlyPost } from "../../../mcp/endpoint.ts";
import { shop } from "../../../shop/index.ts";

export const POST = createEndpoint({ shop });
export const GET = onlyPost;
export const DELETE = onlyPost;
