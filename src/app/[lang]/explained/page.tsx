import { ExplainedPage } from "@/account/explained-page.tsx";
import { type PageRequest, pageData } from "../page-data.ts";

export const dynamic = "force-dynamic";

/** The booking page with an account in English of what the AI, the shop and the customer each do. */
export default async function Page(request: PageRequest) {
	return <ExplainedPage {...(await pageData(request))} />;
}
