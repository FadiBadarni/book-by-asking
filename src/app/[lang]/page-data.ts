import { notFound } from "next/navigation";
import type { PageData } from "@/ask/booking-page.tsx";
import { isLanguage } from "@/ask/language.ts";
import { addDays, localOf } from "@/shop/dates.ts";
import { invented, shop } from "@/shop/index.ts";
import { APPROVED_TOKEN, PENDING_TOKEN } from "@/shop/rehearsal.ts";
import type { ShopFacts } from "@/shop/types.ts";

export interface PageRequest {
	params: Promise<{ lang: string }>;
	searchParams: Promise<Practice>;
}

interface Practice {
	/** The sample customer: approved, or `pending`, or a `visitor` who has yet to sign in. */
	as?: string;
	/** `rehearsal` has the stand-in read the sentences although a site key would let a real AI. */
	ai?: string;
}

const siteKey = process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY || null;

function rehearsalOf({ services, windowDays }: ShopFacts, today: string, { as, ai }: Practice) {
	if (!invented) return null;
	const [plain, , one, two] = services.map(({ id }) => id);
	if (!plain || !one || !two) return null;
	const days = Array.from({ length: windowDays }, (_, away) => addDays(today, away));
	const real = process.env.NODE_ENV === "production" || (siteKey && ai !== "rehearsal");
	return {
		token: as === "pending" ? PENDING_TOKEN : APPROVED_TOKEN,
		signedIn: as !== "visitor",
		ai: real ? null : { services: { plain, one, two }, days, thinks: 1100 },
	};
}

/** Everything the page needs from the server, read at the moment of the visit. */
export async function pageData({ params, searchParams }: PageRequest): Promise<PageData> {
	const { lang } = await params;
	if (!isLanguage(lang)) notFound();
	const facts = await shop.facts();
	const now = new Date();
	const { day } = localOf(now, facts.timeZone);
	return {
		facts,
		drawnAt: now.getTime(),
		language: lang,
		siteKey,
		rehearsal: rehearsalOf(facts, day, await searchParams),
	};
}
