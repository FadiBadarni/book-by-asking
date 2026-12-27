"use client";

import { useAiConnect } from "@tensorpass/aiconnect-react";
import { useEffect, useRef, useState } from "react";
import type { ShopNow } from "../mcp/instructions.ts";
import type { ShopFacts } from "../shop/types.ts";
import { Board } from "./board.tsx";
import { Booked } from "./booked.tsx";
import { Compose } from "./compose.tsx";
import { COPY, type Copy, dayName } from "./copy.ts";
import { Foot } from "./foot.tsx";
import type { Part } from "./heard.ts";
import { LANGUAGE_NAMES, LANGUAGES, type Language } from "./language.ts";
import { change } from "./motion.ts";
import { Sentence } from "./sentence.tsx";
import styles from "./stage.module.css";
import { Stretched } from "./stretched.tsx";
import type { BookingState, Trouble } from "./use-booking.ts";
import { useCut } from "./use-cut.ts";
import { useVisibleHeight } from "./use-visible-height.ts";

interface Props {
	facts: ShopFacts;
	now: ShopNow;
	language: Language;
	booking: BookingState;
	/** What is being written, sent or not. */
	draft: string;
	onDraft: (draft: string) => void;
	/** What follows the language in this page's address. */
	path: string;
}

function troubleText(trouble: Trouble | null, copy: Copy): string | null {
	if (!trouble) return null;
	return typeof trouble === "string" ? copy[trouble] : copy.refused[trouble.reason];
}

export function Stage({ facts, now, language, booking, draft, onDraft, path }: Props) {
	const copy = COPY[language];
	const { state, openPicker } = useAiConnect();
	const account = state.status === "connected" ? state.providerName : null;
	const { offer, choice, mine, reading, reply, sentence } = booking;
	// A time somebody else took says so on its own line.
	const trouble = offer?.taken ? null : troubleText(booking.trouble, copy);
	useVisibleHeight();

	const stage = useRef<HTMLElement>(null);
	const [writing, setWriting] = useState(true);
	const [open, setOpen] = useState<Part | null>(null);
	const { cut, skip, swept, again } = useCut(stage, !writing && offer !== null, reading?.words ?? null);

	const phase = mine
		? "booked"
		: writing || reply
			? "writing"
			: !offer
				? "looking"
				: cut === "ahead"
					? "cutting"
					: "offered";

	const asksBack = reply !== null && !reply.failed;
	useEffect(() => {
		// A question back is answered with new words; after a failure the same ones are sent again.
		if (asksBack) onDraft("");
	}, [asksBack, onDraft]);

	const send = () => {
		if (!booking.answering) return openPicker();
		change("send", () => {
			setWriting(false);
			booking.ask(draft.trim());
			again();
		});
	};

	const chooseAlone = async () => {
		const [first] = facts.services;
		if (!first) return;
		booking.restart();
		setWriting(false);
		const found = await booking.choose({ services: [first.id] }, {});
		if (found) swept();
		else setWriting(true);
	};

	const rewrite = () => {
		onDraft(sentence);
		setOpen(null);
		setWriting(true);
		booking.restart();
	};

	const { standing } = booking;
	const barred = standing === "approved" || standing === "signed_out" ? null : copy.standing[standing];
	const bookable = phase === "offered" && !open ? choice : null;
	const [other] = LANGUAGES.filter((each) => each !== language);

	return (
		<main
			ref={stage}
			className={styles.stage}
			data-phase={phase}
			onPointerDown={phase === "cutting" ? skip : undefined}
		>
			<header className={styles.head}>
				<p>{facts.name}</p>
				{phase === "writing" && other ? (
					<a href={`/${other}${path}`} hrefLang={other} lang={other}>
						{LANGUAGE_NAMES[other]}
					</a>
				) : null}
				{phase === "writing" ? (
					<button type="button" onClick={chooseAlone}>
						{copy.choose}
					</button>
				) : null}
				{phase === "offered" ? (
					<button type="button" onClick={open ? () => setOpen(null) : rewrite}>
						{open ? copy.back : copy.rewrite}
					</button>
				) : null}
			</header>

			{phase === "writing" ? (
				<Compose copy={copy} reply={reply} draft={draft} onDraft={onDraft} onSend={send} trouble={trouble} />
			) : null}

			{(phase === "looking" || phase === "cutting" || cut === "sweeping") && phase !== "booked" ? (
				<Sentence
					text={sentence}
					words={reading?.words ?? null}
					swept={phase === "offered"}
					onSwept={swept}
				/>
			) : null}
			{phase === "looking" ? (
				<div className={styles.looking} data-waiting="true" role="status">
					<Stretched text={copy.looking} />
				</div>
			) : null}

			{offer && (phase === "cutting" || phase === "offered") ? (
				<Board
					facts={facts}
					today={now.day}
					language={language}
					offer={offer}
					booking={booking}
					settled={phase === "offered"}
					open={open}
					onOpen={setOpen}
				/>
			) : null}
			{phase === "offered" && booking.remark && !open ? (
				<p className={styles.remark}>
					<span>{copy.adds(account)}</span> <bdi>{booking.remark}</bdi>
				</p>
			) : null}
			{bookable || (phase === "offered" && (trouble || barred)) ? (
				<Foot
					rises
					urgent={trouble !== null || barred !== null}
					note={trouble ?? barred ?? (standing === "signed_out" ? copy.signIn : copy.rule)}
					bar={
						!bookable || barred
							? undefined
							: {
									text: booking.saving
										? copy.booking
										: copy.book(dayName(bookable.day, now.day, copy), bookable.time),
									busy: booking.saving,
									onTap: booking.accept,
								}
					}
				/>
			) : null}

			{phase === "offered" && open === "service" ? (
				<Foot rises bar={{ text: copy.show, onTap: () => setOpen(null) }} />
			) : null}

			{mine ? (
				<Booked
					booking={mine}
					madeWith={booking.madeWith}
					facts={facts}
					today={now.day}
					language={language}
					saving={booking.saving}
					trouble={trouble}
					onCancel={async () => {
						await booking.cancel();
						setWriting(true);
						onDraft("");
					}}
				/>
			) : null}
		</main>
	);
}
