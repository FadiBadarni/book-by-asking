import { ExplainedPage } from "@/account/explained-page.tsx";
import { type PageRequest, pageData } from "../page-data.ts";
import { freeTime } from "./free-time.ts";

export const dynamic = "force-dynamic";

/** The booking page with an account in English of what the AI, the shop and the customer each do. */
export default async function Page(request: PageRequest) {
	const [data, free] = await Promise.all([pageData(request), freeTime()]);
	return <ExplainedPage {...data} free={free} readFree={freeTime} />;
}
