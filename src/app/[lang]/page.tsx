import { redirect } from "next/navigation";
import { BookingPage } from "@/ask/booking-page.tsx";
import { invented } from "@/shop/index.ts";
import { type PageRequest, pageData } from "./page-data.ts";

// Free times and the shop's clock belong to the moment of the visit.
export const dynamic = "force-dynamic";

export default async function Page(request: PageRequest) {
	const data = await pageData(request);
	// The public meets the invented shop only where the page says that it is one.
	if (invented && process.env.NODE_ENV === "production") redirect(`/${data.language}/explained`);
	return <BookingPage {...data} />;
}
