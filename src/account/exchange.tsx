import { Fragment } from "react";
import type { BookingState } from "../ask/use-booking.ts";
import styles from "./exchange.module.css";

/** The same data over fewer lines: a list of plain values stands on one. */
function laidOut(data: unknown): string {
	return JSON.stringify(data, null, 2).replace(/\[\s+([^[\]{}]*?)\s+\]/g, (_, values: string) => {
		return `[${values.replace(/\n\s*/g, " ")}]`;
	});
}

/** What a tool answered, which is text and nearly always holds data. */
function answerLaidOut(result: string): string {
	try {
		return laidOut(JSON.parse(result));
	} catch {
		return result;
	}
}

function Message({ title, text }: { title: string; text: string }) {
	return (
		<section>
			<h2>{title}</h2>
			<pre>
				<bdi>{text}</bdi>
			</pre>
		</section>
	);
}

/** The conversation with the AI in full: what it was told, asked, called and answered. */
export function Exchange({ sent }: { sent: BookingState["sent"] }) {
	return (
		<div className={styles.exchange}>
			{sent.turns.map(({ question, tools, answer }, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: a conversation only grows at its end.
				<Fragment key={i}>
					<Message title="You wrote" text={question} />
					{tools.map(({ call, result, approval }) => (
						<Fragment key={call.id}>
							<Message title={`The AI called ${call.name}`} text={laidOut(call.arguments)} />
							{result ? (
								<Message title="The shop answered" text={answerLaidOut(result)} />
							) : approval?.status === "pending" ? (
								<Message
									title="The page holds this call"
									text="It goes to the shop when you tap the red bar."
								/>
							) : null}
						</Fragment>
					))}
					{answer ? <Message title="The AI answered" text={answer} /> : null}
				</Fragment>
			))}
			<Message title="What the AI was told first" text={sent.instructions} />
		</div>
	);
}
