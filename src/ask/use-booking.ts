"use client";

import type { ApprovalPolicy } from "@tensorpass/aiconnect";
import { useAiChat } from "@tensorpass/aiconnect-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { instructionsFor, type ShopNow } from "../mcp/instructions.ts";
import type { BookingLine, FoundTimes, RefusedResult } from "../mcp/results.ts";
import type { ShopFacts } from "../shop/types.ts";
import { change } from "./motion.ts";
import {
	askedToBook,
	bookedByModel,
	type Choice,
	firstChoice,
	type Offer,
	picked,
	readingOf,
	type Said,
} from "./offer.ts";
import type { Session } from "./session.ts";
import { createShopTools, type Search } from "./shop-tools.ts";

/** Searching runs at once. Every booking waits for the customer's own tap, whatever they allowed before. */
const BOOKING_ASKS: ApprovalPolicy = {
	mode: "ask",
	rules: [
		{ tool: "find_times", effect: "allow" },
		{ tool: "book_time", effect: "ask" },
	],
};

/** Offline: nothing was sent. Unsure: a booking was, and its answer never came. */
export type Trouble = "offline" | "unsure" | RefusedResult;

export function useBooking(facts: ShopFacts, now: ShopNow, session: Session) {
	const token = useRef(session.token);
	token.current = session.token;
	const [tools] = useState(() => createShopTools(() => token.current));

	/** The customer's sentence. It grows while the model asks back, until a search answers it. */
	const [sentence, setSentence] = useState("");
	const [mine, setMine] = useState<BookingLine | null>(null);
	/** What the customer chose by hand, which stands until their next sentence. */
	const [chosen, setChosen] = useState<Offer | null>(null);
	const [saving, setSaving] = useState(false);
	const [trouble, setTrouble] = useState<Trouble | null>(null);

	const system = useMemo(
		() => instructionsFor({ facts, now, standing: session.standing, booking: null }),
		[facts, now, session.standing],
	);
	const chat = useAiChat({ system, tools: tools.forModel, approval: BOOKING_ASKS });
	const turn = chat.turns.at(-1);
	const reading = useMemo(() => (turn ? readingOf(turn, sentence) : null), [turn, sentence]);
	const asked = turn ? askedToBook(turn) : null;
	const ended = useMemo(() => (turn ? bookedByModel(turn) : null), [turn]);

	const offer = chosen ?? reading?.offer ?? null;
	const choice = chosen ? chosen.choice : (asked?.choice ?? offer?.choice ?? null);
	/** What the model said instead of searching: a question back, a refusal, or why it could not answer. */
	const reply =
		!chat.busy && turn && !reading ? { text: chat.error ?? turn.answer, failed: chat.error !== null } : null;

	/** The customer's upcoming booking, read from the shop: on arrival, and when an answer was lost. */
	const readMine = useCallback(async () => {
		const answer = await tools.call("my_booking", {});
		const booking = answer.kind === "my_booking" ? answer.booking : null;
		setMine(booking);
		return booking;
	}, [tools]);

	useEffect(() => {
		tools.customerChanged();
		if (session.token) readMine().catch(() => setTrouble("offline"));
		else setMine(null);
	}, [session.token, tools, readMine]);

	useEffect(() => {
		if (ended?.kind === "booked") change("yours", () => setMine(ended.booking));
		if (ended?.kind === "refused") setTrouble(ended);
	}, [ended]);

	/** Sends a sentence, or the answer to what the model asked back. */
	const ask = (words: string) => {
		setSentence(reply && !reply.failed ? `${sentence} ${words}` : words);
		setChosen(null);
		setTrouble(null);
		if (reply?.failed) chat.dropFailedTurn();
		void chat.send(words);
	};

	/** Forgets the sentence and everything it led to. */
	const restart = () => {
		chat.reset();
		setSentence("");
		setChosen(null);
		setTrouble(null);
	};

	/** A search from the page's own buttons: no model is asked. Null when the shop cannot be reached. */
	const find = useCallback(
		async (search: Search): Promise<FoundTimes | null> => {
			setTrouble(null);
			const found = await tools.call("find_times", { ...search }).catch(() => null);
			if (found?.kind === "times") return found;
			setTrouble(found?.kind === "refused" ? found : "offline");
			return null;
		},
		[tools],
	);

	/** Whether the search came back. */
	const choose = async (search: Search, said: Said): Promise<boolean> => {
		const found = await find(search);
		if (found) setChosen({ search, found, said, choice: firstChoice(found) });
		return found !== null;
	};

	const pick = (time: Choice) => {
		setTrouble(null);
		if (offer) setChosen(picked(offer, time));
	};

	const book = async () => {
		if (!offer || !choice || saving) return;
		setTrouble(null);
		if (asked && !chosen) return asked.decide(true);
		asked?.decide(false);
		setSaving(true);
		const services = offer.found.services.map(({ id }) => id);
		try {
			const answer = await tools.call("book_time", { services, ...choice });
			if (answer.kind === "booked") change("yours", () => setMine(answer.booking));
			if (answer.kind === "refused") {
				setTrouble(answer);
				if (answer.booking) setMine(answer.booking);
				if (answer.nearest) {
					setChosen({ ...offer, choice: null, found: { ...offer.found, fits: false, days: answer.nearest } });
				}
			}
		} catch {
			// The answer was lost, not necessarily the booking: ask the shop before anyone tries again.
			await readMine()
				.then((booking) => !booking && setTrouble("offline"))
				.catch(() => setTrouble("unsure"));
		} finally {
			setSaving(false);
		}
	};

	const cancel = async () => {
		if (!mine || saving) return;
		setSaving(true);
		setTrouble(null);
		try {
			const answer = await tools.call("cancel_booking", { day: mine.day, time: mine.time });
			if (answer.kind === "refused") setTrouble(answer);
			if (answer.kind === "cancelled") {
				change("back", () => {
					setMine(null);
					restart();
				});
			}
		} catch {
			await readMine().catch(() => setTrouble("offline"));
		} finally {
			setSaving(false);
		}
	};

	return {
		account: chat.connected ? "own" : "free",
		answering: chat.answering,
		looking: chat.busy && !reading,
		sentence,
		reply,
		reading,
		offer,
		choice,
		mine,
		saving,
		trouble,
		ask,
		restart,
		find,
		choose,
		pick,
		book,
		cancel,
	};
}

export type BookingState = ReturnType<typeof useBooking>;
