import { notFound } from "next/navigation";
import { BookingPage } from "@/ask/booking-page.tsx";
import { isLanguage } from "@/ask/language.ts";
import { addDays, localOf } from "@/shop/dates.ts";
import { shop } from "@/shop/index.ts";
import { APPROVED_TOKEN, PENDING_TOKEN } from "@/shop/rehearsal.ts";
import type { ShopFacts } from "@/shop/types.ts";

// Free times and the shop's clock belong to the moment of the visit.
export const dynamic = "force-dynamic";

interface Props {
	params: Promise<{ lang: string }>;
	searchParams: Promise<{ as?: string }>;
}

/** The sample customer: approved, or `as=pending`, or `as=visitor` who has yet to sign in. */
function rehearsalOf({ services, windowDays }: ShopFacts, today: string, as?: string) {
	if (process.env.NODE_ENV === "production" || process.env.SHOP_SLUG) return null;
	const [plain, , one, two] = services.map(({ id }) => id);
	if (!plain || !one || !two) return null;
	const days = Array.from({ length: windowDays }, (_, away) => addDays(today, away));
	return {
		token: as === "pending" ? PENDING_TOKEN : APPROVED_TOKEN,
		signedIn: as !== "visitor",
		services: { plain, one, two },
		days,
		thinks: 1100,
	};
}

export default async function Page({ params, searchParams }: Props) {
	const { lang } = await params;
	if (!isLanguage(lang)) notFound();
	const facts = await shop.facts();
	const now = new Date();
	const { day } = localOf(now, facts.timeZone);
	return (
		<BookingPage
			facts={facts}
			drawnAt={now.getTime()}
			language={lang}
			siteKey={process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY ?? null}
			rehearsal={rehearsalOf(facts, day, (await searchParams).as)}
		/>
	);
}
