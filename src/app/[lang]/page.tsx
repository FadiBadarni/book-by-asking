import { BookingPage } from "@/ask/booking-page.tsx";
import { type PageRequest, pageData } from "./page-data.ts";

// Free times and the shop's clock belong to the moment of the visit.
export const dynamic = "force-dynamic";

export default async function Page(request: PageRequest) {
	return <BookingPage {...(await pageData(request))} />;
}
