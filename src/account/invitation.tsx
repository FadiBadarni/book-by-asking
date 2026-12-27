import type { Language } from "../ask/language.ts";
import styles from "./account.module.css";

/** What each example shows: the simple case, a question that has to be asked, and what no sentence can do. */
const SHOWS = ["", "It should ask how many.", "It still cannot book by itself."];

export const EXAMPLES: Record<Language, readonly { say: string; means: string }[]> = {
	ar: [
		{ say: "أنا والولدين، الثلاثاء عالخمسة هيك", means: "Me and my two boys, Tuesday around five." },
		{ say: "بدي موعد إلي أنا والأولاد الثلاثاء", means: "Me and the kids, Tuesday." },
		{ say: "احجزلي الثلاثاء عالخمسة وما تسألني", means: "Book me Tuesday at five and don't ask me." },
	],
	he: [
		{ say: "אני ושני הבנים, יום שלישי בסביבות חמש", means: "Me and my two boys, Tuesday around five." },
		{ say: "צריך תור, אני והילדים, ביום שלישי", means: "Me and the kids, Tuesday." },
		{ say: "תזמין לי ליום שלישי בחמש בלי לשאול", means: "Book me Tuesday at five and don't ask me." },
	],
};

interface Props {
	language: Language;
	onTake: (sentence: string) => void;
}

/** What stands beside the page before anything was asked. */
export function Invitation({ language, onTake }: Props) {
	return (
		<section className={styles.invitation}>
			<h2>Ask this barber for a time in your own words.</h2>
			<p>
				Arabic, Hebrew or English. An AI reads the sentence through AI Connect, your own if you connect one,
				and searches the shop's free times. It cannot book, only your tap can. This side shows what the AI,
				the shop and you did.
			</p>
			<p>Write your own sentence, or take one of these:</p>
			<ul>
				{EXAMPLES[language].map(({ say, means }, i) => (
					<li key={say}>
						<button type="button" lang={language} dir="rtl" onClick={() => onTake(say)}>
							{say}
						</button>
						<p>
							<span>{means}</span> {SHOWS[i]}
						</p>
					</li>
				))}
			</ul>
		</section>
	);
}
