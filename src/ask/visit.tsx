import { type ReactNode, useState } from "react";
import type { ShopNow } from "../mcp/instructions.ts";
import type { ShopFacts } from "../shop/types.ts";
import type { Language } from "./language.ts";
import type { Session } from "./session.ts";
import { Stage } from "./stage.tsx";
import { type BookingState, useBooking } from "./use-booking.ts";

/** What there is to know about a visit from outside the page. */
export interface VisitState {
	facts: ShopFacts;
	language: Language;
	booking: BookingState;
	/** Puts a sentence into the field, for the visitor to send. */
	write: (sentence: string) => void;
}

/** Sets the page into something larger that follows the visit. */
export type Surroundings = (page: ReactNode, visit: VisitState) => ReactNode;

interface Props {
	facts: ShopFacts;
	now: ShopNow;
	language: Language;
	session: Session;
	path: string;
	around?: Surroundings;
}

export function Visit({ facts, now, language, session, path, around }: Props) {
	const booking = useBooking(facts, now, session);
	const [draft, setDraft] = useState("");
	const page = (
		<Stage
			facts={facts}
			now={now}
			language={language}
			booking={booking}
			draft={draft}
			onDraft={setDraft}
			path={path}
		/>
	);
	const write = (sentence: string) => {
		setDraft(sentence);
		document.querySelector<HTMLTextAreaElement>("main textarea")?.focus();
	};
	return around ? around(page, { facts, language, booking, write }) : page;
}
