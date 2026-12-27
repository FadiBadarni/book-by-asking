"use client";

import type { ApprovalPolicy } from "@tensorpass/aiconnect";
import { useAiChat } from "@tensorpass/aiconnect-react";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { instructionsFor, type ShopNow } from "../mcp/instructions.ts";
import type { BookingLine, FoundTimes, RefusedResult } from "../mcp/results.ts";
import type { ShopFacts, Standing } from "../shop/types.ts";
import { change } from "./motion.ts";
import {
	askedToBook,
	bookedByModel,
	type Choice,
	isBooking,
	type Offer,
	offerOf,
	picked,
	readingOf,
	type Said,
	sameTime,
	without,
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

/** An answer without a letter in it says nothing: it is how the model leaves the word to the page. */
const wordsIn = (answer: string | undefined) => (answer && /\p{L}/u.test(answer) ? answer.trim() : null);

export function useBooking(facts: ShopFacts, now: ShopNow, session: Session) {
	const token = useRef(session.token);
	token.current = session.token;
	const [tools] = useState(() => createShopTools(() => token.current));

	/** What the customer wrote, message by message: a sentence, and their answers when the model asks back. */
	const [messages, setMessages] = useState<string[]>([]);
	const sentence = messages.join(" ");
	const [mine, setMine] = useState<BookingLine | null>(null);
	/** The words the booking was made with. Null for one that was there before. */
	const [madeWith, setMadeWith] = useState<Said | null>(null);
	const [standing, setStanding] = useState<Standing>("signed_out");
	/** What the customer chose by hand, which stands until their next sentence. */
	const [chosen, setChosen] = useState<Offer | null>(null);
	const [saving, setSaving] = useState(false);
	/** Taps can come faster than the page redraws, so the lock is not a state. */
	const busy = useRef(false);
	const [trouble, setTrouble] = useState<Trouble | null>(null);
	/** The customer said yes to a booking and is signing in for it. */
	const [waiting, setWaiting] = useState(false);

	/** What the model was told before the sentence, as the conversation started. */
	const [instructions, setInstructions] = useState("");
	const system = useMemo(
		() => instructionsFor({ facts, now, standing, booking: mine }),
		[facts, now, standing, mine],
	);
	const chat = useAiChat({ system, tools: tools.forModel, approval: BOOKING_ASKS });
	const turn = chat.turns.at(-1);
	const reading = useMemo(() => (turn ? readingOf(turn, sentence) : null), [turn, sentence]);
	const asked = turn ? askedToBook(turn) : null;
	const ended = useMemo(() => (turn ? bookedByModel(turn) : null), [turn]);

	const offer = chosen ?? reading?.offer ?? null;
	const choice = chosen ? chosen.choice : (asked?.choice ?? offer?.choice ?? null);
	/** What the model had to say beside its search. */
	const remark = !chat.busy && reading && !chosen ? wordsIn(turn?.answer) : null;
	/** What the model said instead of searching: a question back, a refusal, or why it could not answer. */
	const reply =
		!chat.busy && turn && !reading ? { text: chat.error ?? turn.answer, failed: chat.error !== null } : null;

	/** The customer's standing and upcoming booking, read from the shop: on arrival, and when an answer was lost. */
	const readMine = useCallback(async () => {
		const answer = await tools.call("my_booking", {});
		const { standing, booking } =
			answer.kind === "my_booking" ? answer : { standing: "signed_out" as const, booking: null };
		setStanding(standing);
		setMine(booking);
		return booking;
	}, [tools]);

	useEffect(() => {
		tools.prepare();
		tools.customerChanged();
		if (session.token) {
			readMine().catch(() => setTrouble("offline"));
			return;
		}
		setStanding("signed_out");
		setMine(null);
	}, [session.token, tools, readMine]);

	/** Runs one change at the shop at a time. */
	const alone = async (work: () => Promise<void>) => {
		if (busy.current) return;
		busy.current = true;
		setSaving(true);
		setTrouble(null);
		try {
			await work();
		} finally {
			busy.current = false;
			setSaving(false);
		}
	};

	const made = (booking: BookingLine, said: Said) =>
		change("yours", () => {
			setMine(booking);
			setMadeWith(said);
		});

	const refused = (answer: RefusedResult) => {
		setTrouble(answer);
		if (answer.reason === "not_signed_in") setStanding("signed_out");
		if (answer.booking) setMine(answer.booking);
		if (answer.nearest && offer && choice) setChosen(without(offer, choice, answer.nearest));
	};

	const onEnded = useEffectEvent((answer: NonNullable<typeof ended>) => {
		if (answer.kind === "booked") made(answer.booking, offer?.said ?? {});
		else refused(answer);
	});
	useEffect(() => {
		if (ended) onEnded(ended);
	}, [ended]);

	// The kit gives a reloaded page its last conversation back, without the sentence this page draws.
	const { restored } = chat;
	const onRestored = useEffectEvent(() => chat.reset());
	useEffect(() => {
		if (restored) onRestored();
	}, [restored]);

	/** Sends a sentence, or the answer to what the model asked back. */
	const ask = (words: string) => {
		const before = reply?.failed ? messages.slice(0, -1) : reply ? messages : [];
		setMessages([...before, words]);
		setChosen(null);
		setTrouble(null);
		// The model hears its instructions as a conversation starts, and the clock and the customer's standing move on.
		if (before.length === 0) {
			chat.reset();
			setInstructions(system);
		} else if (reply?.failed) chat.dropFailedTurn();
		void chat.send(words);
	};

	/** Forgets the sentence and everything it led to. */
	const restart = () => {
		chat.reset();
		setMessages([]);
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
		if (found) setChosen(offerOf(search, found, said));
		return found !== null;
	};

	const pick = (time: Choice) => {
		setTrouble(null);
		if (offer) setChosen(picked(offer, time));
	};

	const book = () =>
		alone(async () => {
			if (!offer || !choice) return;
			if (asked && !chosen) return asked.decide(true);
			asked?.decide(false);
			const services = offer.found.services.map(({ id }) => id);
			try {
				const answer = await tools.call("book_time", { services, ...choice });
				if (answer.kind === "booked") made(answer.booking, offer.said);
				if (answer.kind === "refused") refused(answer);
			} catch {
				// The answer was lost, not necessarily the booking: ask the shop before anyone tries again.
				await readMine()
					.then((booking) => {
						if (sameTime(booking, choice)) setMadeWith(offer.said);
						if (!booking) setTrouble("offline");
					})
					.catch(() => setTrouble("unsure"));
			}
		});

	/** The customer's yes. A visitor signs in first, and the booking they said yes to goes on from there. */
	const accept = () => {
		if (standing === "approved") return book();
		setWaiting(true);
		session.signIn();
	};

	const onSignedIn = useEffectEvent(() => {
		if (standing === "approved" && !mine) void book();
	});
	useEffect(() => {
		if (!waiting || standing === "signed_out") return;
		setWaiting(false);
		onSignedIn();
	}, [waiting, standing]);

	const cancel = () =>
		alone(async () => {
			if (!mine) return;
			try {
				const answer = await tools.call("cancel_booking", { day: mine.day, time: mine.time });
				if (answer.kind === "refused") setTrouble(answer);
				if (answer.kind === "refused" && answer.reason === "not_found") setMine(null);
				if (answer.kind === "cancelled") {
					change("back", () => {
						setMine(null);
						setMadeWith(null);
						restart();
					});
				}
			} catch {
				await readMine().catch(() => setTrouble("offline"));
			}
		});

	return {
		answering: chat.answering,
		/** The whole exchange with the model, as it went. */
		sent: { instructions, turns: chat.turns },
		sentence,
		reply,
		remark,
		reading,
		offer,
		choice,
		/** Whether the model asked to book the choice. It waits for the customer's yes like any other. */
		askedByModel: asked !== null && !chosen,
		mine,
		madeWith,
		standing,
		saving: saving || (turn !== undefined && isBooking(turn)),
		trouble,
		ask,
		restart,
		find,
		choose,
		pick,
		accept,
		cancel,
	};
}

export type BookingState = ReturnType<typeof useBooking>;
