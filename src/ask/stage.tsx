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
import type { Language } from "./language.ts";
import { change } from "./motion.ts";
import { Sentence } from "./sentence.tsx";
import type { Session } from "./session.ts";
import styles from "./stage.module.css";
import { Stretched } from "./stretched.tsx";
import { type Trouble, useBooking } from "./use-booking.ts";
import { useCut } from "./use-cut.ts";
import { useVisibleHeight } from "./use-visible-height.ts";

interface Props {
	facts: ShopFacts;
	now: ShopNow;
	language: Language;
	session: Session;
}

function troubleText(trouble: Trouble | null, copy: Copy): string | null {
	if (!trouble) return null;
	return typeof trouble === "string" ? copy[trouble] : copy.refused[trouble.reason];
}

export function Stage({ facts, now, language, session }: Props) {
	const copy = COPY[language];
	const { openPicker } = useAiConnect();
	const booking = useBooking(facts, now, session);
	const { offer, choice, mine, reading, reply, sentence } = booking;
	const trouble = troubleText(booking.trouble, copy);
	useVisibleHeight();

	const stage = useRef<HTMLElement>(null);
	const [draft, setDraft] = useState("");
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
		if (asksBack) setDraft("");
	}, [asksBack]);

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
		setDraft(sentence);
		setOpen(null);
		setWriting(true);
		booking.restart();
	};

	const { standing } = session;
	const barred = standing === "approved" || standing === "signed_out" ? null : copy.standing[standing];

	return (
		<main
			ref={stage}
			className={styles.stage}
			data-phase={phase}
			onPointerDown={phase === "cutting" ? skip : undefined}
		>
			<header className={styles.head}>
				<p>{facts.name}</p>
				{phase === "writing" ? (
					<button type="button" onClick={chooseAlone}>
						{copy.choose}
					</button>
				) : null}
				{phase === "offered" && !open ? (
					<button type="button" onClick={rewrite}>
						{copy.rewrite}
					</button>
				) : null}
			</header>

			{phase === "writing" ? (
				<Compose
					copy={copy}
					reply={reply?.text ?? null}
					draft={draft}
					onDraft={setDraft}
					onSend={send}
					trouble={trouble}
				/>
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
					copy={copy}
					offer={offer}
					booking={booking}
					settled={phase === "offered"}
					open={open}
					onOpen={setOpen}
				/>
			) : null}
			{phase === "offered" && choice && !open ? (
				<Foot
					rises
					urgent={trouble !== null || barred !== null}
					note={trouble ?? barred ?? copy.rule}
					bar={
						barred
							? undefined
							: {
									text: booking.saving
										? copy.booking
										: copy.book(dayName(choice.day, now.day, copy), choice.time),
									busy: booking.saving,
									onTap: session.token ? booking.book : session.signIn,
								}
					}
				/>
			) : null}

			{mine ? (
				<Booked
					booking={mine}
					said={offer?.said ?? {}}
					today={now.day}
					copy={copy}
					saving={booking.saving}
					trouble={trouble}
					onCancel={async () => {
						await booking.cancel();
						setWriting(true);
						setDraft("");
					}}
				/>
			) : null}
		</main>
	);
}
