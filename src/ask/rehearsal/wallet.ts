import type { ChatEvent, WalletProvider } from "@tensorpass/aiconnect";
import type { Hours } from "../../mcp/hours.ts";
import { NOTHING_TO_ADD } from "../../mcp/instructions.ts";
import { readAnswer } from "../shop-tools.ts";

type Asked = {
	messages: { role: string; content: unknown }[];
	tools?: { name: string }[];
};

/** A phrase this stand-in understands, and what it stands for. */
interface Phrase<Meaning = string> {
	words: RegExp;
	means: Meaning;
}

const PEOPLE: Phrase[] = [
	{
		words:
			/(?:أحلق )?أنا والولدين|אני ושני הבנים|(?:תור )?לי ולשני הבנים(?: שלי)?|a cut for me and my two boys/iu,
		means: "two",
	},
	{ words: /أنا وابني|אני והבן(?: שלי)?|me and my (?:son|boy)/iu, means: "one" },
	{ words: /(?:أنا )?والأولاد|(?:אני )?והילדים|(?:me and )?the kids/iu, means: "how many" },
];
/** The number of days ahead, or the English weekday. */
const DAYS: Phrase[] = [
	{ words: /اليوم|היום|today/iu, means: "0" },
	{ words: /بكرا|بكرة|غدًا|מחר|tomorrow/iu, means: "1" },
	{ words: /(?:يوم )?الاثنين|יום שני|monday/iu, means: "Monday" },
	{ words: /(?:يوم )?الثلاثاء|(?:יום|ביום) שלישי|tuesday/iu, means: "Tuesday" },
	{ words: /(?:يوم )?الأربعاء|(?:יום|ביום) רביעי|wednesday/iu, means: "Wednesday" },
];
const HOURS: Phrase<Hours>[] = [
	{ words: /عالخمسة بالضبط|בחמש בדיוק|exactly at five/iu, means: { from: "17:00", to: "17:01" } },
	{
		words: /عالخمسة(?: هيك)?|(?:בסביבות|ב)?חמש(?=\s|$)(?<!אחרי חמש)|(?:around|at) five/iu,
		means: { near: "17:00" },
	},
	{ words: /بعد (?:الخمسة|الشغل)|אחרי (?:חמש|העבודה)|after (?:five|work)/iu, means: { from: "17:00" } },
	{ words: /الصبح|בבוקר|morning/iu, means: { to: "13:00" } },
];

const ASKS_BACK = "كم ولد بدو يحلق؟";

const ASKED_TO_BOOK = /احجزلي|תזמין לי|book me/iu;

function match<Meaning>(phrases: readonly Phrase<Meaning>[], sentence: string) {
	for (const { words, means } of phrases) {
		const said = words.exec(sentence)?.[0];
		if (said) return { said, means };
	}
	return null;
}

export interface Rehearsal {
	/** The ids of the plain cut and of the cuts with one and two sons. */
	services: { plain: string; one: string; two: string };
	/** The bookable days, today first. */
	days: string[];
	/** How long the stand-in thinks before each answer, in milliseconds. */
	thinks: number;
}

/**
 * Stands in for a visitor's AI account while the page is built and tested: it reads a few set
 * phrases and answers in the wallet protocol. It is no model, and only development loads it.
 */
export function rehearsalWallet({ services, days, thinks }: Rehearsal): WalletProvider {
	const link = { connected: true, providerName: "Rehearsal" } as const;

	function dayMeant(means: string): string | undefined {
		if (/\d/.test(means)) return days[Number(means)];
		const nameOf = (day: string) =>
			new Date(`${day}T00:00:00Z`).toLocaleDateString("en", { weekday: "long", timeZone: "UTC" });
		return days.find((day) => nameOf(day) === means);
	}

	const calls = (name: string, args: object) => ({
		content: "",
		toolCalls: [{ id: crypto.randomUUID(), name, arguments: args }],
	});

	function answer({ messages, tools }: Asked) {
		const last = messages.at(-1);
		const text = String(last?.content ?? "");
		const said = messages
			.filter(({ role }) => role === "user")
			.map(({ content }) => String(content))
			.join(" ");
		if (last?.role === "tool") {
			// The kit hands a tool's answer over between two marks of its own.
			const found = readAnswer(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
			const mayBook = ASKED_TO_BOOK.test(said) && tools?.some(({ name }) => name === "book_time");
			if (mayBook && found?.kind === "times" && found.best) {
				const { day, time } = found.best;
				return calls("book_time", { services: found.services.map(({ id }) => id), day, time });
			}
			return { content: NOTHING_TO_ADD, toolCalls: undefined };
		}
		const people = match(PEOPLE, said);
		const number = people?.means === "how many" ? /ولدين|اثنين|שניים|two/iu.exec(text)?.[0] : undefined;
		const who = people && number ? { ...people, means: "two" } : people;
		if (who?.means === "how many") return { content: ASKS_BACK, toolCalls: undefined };
		const day = match(DAYS, said);
		const time = match(HOURS, said);
		const args = {
			services: [who?.means === "two" ? services.two : who?.means === "one" ? services.one : services.plain],
			...(day ? { days: [dayMeant(day.means)] } : {}),
			...time?.means,
			heard: {
				...(who ? { service: number ? [who.said, number] : [who.said] } : {}),
				...(day ? { day: [day.said] } : {}),
				...(time ? { time: [time.said] } : {}),
			},
		};
		return calls("find_times", args);
	}

	return {
		isAIWallet: true,
		onLink: () => () => {},
		request: async (method, params, onEvent?: (event: ChatEvent) => void, signal?: AbortSignal) => {
			if (method !== "chat") return link;
			await new Promise((resolve) => setTimeout(resolve, thinks));
			signal?.throwIfAborted();
			const { content, toolCalls } = answer(params as Asked);
			onEvent?.({ kind: "start", providerName: link.providerName, model: "rehearsal" });
			if (content) onEvent?.({ kind: "text", delta: content });
			return {
				message: { role: "assistant", content, ...(toolCalls ? { toolCalls } : {}) },
				finishReason: toolCalls ? "toolCalls" : "stop",
				model: "rehearsal",
			};
		},
	};
}
