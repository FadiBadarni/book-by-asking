import { notFound } from "next/navigation";
import { BookingPage } from "@/ask/booking-page.tsx";
import { isLanguage } from "@/ask/language.ts";
import { addDays, localOf, weekdayName, weekdayOf } from "@/shop/dates.ts";
import { shop } from "@/shop/index.ts";
import { APPROVED_TOKEN } from "@/shop/rehearsal.ts";
import type { ShopFacts } from "@/shop/types.ts";

// Free times and the shop's clock belong to the moment of the visit.
export const dynamic = "force-dynamic";

function rehearsalOf({ services, windowDays }: ShopFacts, today: string) {
	if (process.env.NODE_ENV === "production" || process.env.SHOP_SLUG) return null;
	const [plain, , one, two] = services.map(({ id }) => id);
	if (!plain || !one || !two) return null;
	const days = Array.from({ length: windowDays }, (_, away) => addDays(today, away));
	return { token: APPROVED_TOKEN, services: { plain, one, two }, days, thinks: 1100 };
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
	const { lang } = await params;
	if (!isLanguage(lang)) notFound();
	const facts = await shop.facts();
	const { day, time } = localOf(new Date(), facts.timeZone);
	const now = { day, time, weekday: weekdayName(weekdayOf(day)) };
	return (
		<BookingPage
			facts={facts}
			now={now}
			language={lang}
			siteKey={process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY ?? null}
			rehearsal={rehearsalOf(facts, day)}
		/>
	);
}
