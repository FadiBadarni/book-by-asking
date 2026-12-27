import type { Part } from "../ask/heard.ts";
import { type Choice, type Offer, sameTime } from "../ask/offer.ts";
import type { BookingState } from "../ask/use-booking.ts";
import { CLOSE } from "../mcp/hours.ts";
import { minutesOf } from "../shop/dates.ts";
import type { LocalDay, ShopFacts } from "../shop/types.ts";
import { type Step, UNCUT } from "./hanging.ts";
import { fatesOf, neededFor, type Strand, shownOf } from "./strands.ts";

/** One thing the customer said, when it cuts and how many free times it leaves. */
export interface Beat {
	part: Part;
	at: number;
	left: number;
}

export interface Scene {
	/** What happens to each strand, in the order of the strands. */
	steps: Step[][];
	/** The one day the drawing moves to, or null for all of them, and when it does. */
	day: LocalDay | null;
	turnsAt: number;
	/** The hours asked for on that day, in minutes. */
	asked: [from: number, to: number] | null;
	/** The time that is offered or booked, and when it is written. */
	chosen: Choice | null;
	choosesAt: number;
	/** Whether what is cut falls to the floor. A booking from before was not cut out in this visit. */
	falls: boolean;
}

export type Seen = Pick<BookingState, "offer" | "choice" | "mine" | "madeWith">;

/** How long a strand is that holds just what the customer wants, in the page's unit. */
export const ENOUGH = 176;
/** All that follows is in milliseconds. How long a cut takes to pass over the strands, and starts after its word. */
const PASS = 460;
const AFTER_WORD = 240;
/** How long a strand that is too short stays, for its length to be seen. */
const SHORT = 340;
/** From each thing the customer said to the next, or from one that has nothing more to cut. */
const LASTS: Record<Part, number> = { service: 1250, day: 780, time: 760 };
const IDLES = 420;
const TURNS = 560;

/** Every strand at once, with the changes of the whole scene that they share. */
const AT_ONCE = {
	day: null,
	turnsAt: 0,
	asked: null,
	chosen: null,
	choosesAt: 0,
	falls: true,
} satisfies Partial<Scene>;

const passes = (i: number, all: number) => (i / all) * PASS;

function askedOf({ search }: Offer): Scene["asked"] {
	const { near, from, to } = search;
	if (near) return [minutesOf(near) - CLOSE, minutesOf(near) + CLOSE];
	return from || to ? [from ? minutesOf(from) : 0, to ? minutesOf(to) : 24 * 60] : null;
}

/** When each thing the customer said cuts. What they left open cuts nothing and takes no time. */
export function beatsOf({ search }: Offer, fates: readonly (Part | null)[]): Beat[] {
	const said: Record<Part, boolean> = {
		service: true,
		day: search.days !== undefined,
		time: Boolean(search.near ?? search.from ?? search.to),
	};
	const beats: Beat[] = [];
	let [at, left] = [0, fates.length];
	for (const part of ["service", "day", "time"] as const) {
		const cut = fates.filter((fate) => fate === part).length;
		left -= cut;
		if (!said[part] && cut === 0) continue;
		beats.push({ part, at, left });
		at += cut > 0 ? LASTS[part] : IDLES;
		if (part === "day" && cut > 0 && left > 0) at += TURNS;
	}
	return beats;
}

/** When the last cut is over and the time can be shown. */
export function endOf(beats: readonly Beat[], all: number): number {
	const last = beats.at(-1);
	return last ? last.at + (last.left < all ? LASTS[last.part] : IDLES) : 0;
}

/** Only the booked strand stays. */
function booked(strands: readonly Strand[], { offer, madeWith }: Seen, { day, time }: Choice): Scene {
	const stays: Step = { at: 0, long: ENOUGH, ink: "booked" };
	const goes: Step = { at: 0, long: 0, ink: "free" };
	return {
		...AT_ONCE,
		steps: strands.map((strand) => [sameTime(strand, { day, time }) ? stays : goes]),
		day,
		asked: madeWith && offer ? askedOf(offer) : null,
		chosen: { day, time },
		falls: madeWith !== null,
	};
}

/**
 * What the visit does to the strands. The sentence cuts in the order its words settle things: the
 * service gives every strand its length and ends the short ones, then the other days go, then the
 * other hours. The offered time is left, or the nearest ones grow back. Unless the scene `plays`, all
 * of that is there at once.
 */
export function sceneOf(strands: readonly Strand[], seen: Seen, facts: ShopFacts, plays: boolean): Scene {
	const { offer, choice, mine } = seen;
	if (mine) return booked(strands, seen, mine);
	if (!offer) {
		const grows = (_: Strand, i: number): Step[] => [
			{ at: plays ? passes(i, strands.length) : 0, long: UNCUT, ink: "free" },
		];
		return { ...AT_ONCE, steps: strands.map(grows) };
	}
	const needed = neededFor(offer, facts);
	const fates = fatesOf(strands, offer, facts);
	const shown = shownOf(strands, offer, facts);
	const beats = beatsOf(offer, fates);
	const startOf = (part: Part) => beats.find((beat) => beat.part === part)?.at ?? 0;
	const choosesAt = plays ? endOf(beats, strands.length) : 0;

	const steps = strands.map((strand, i): Step[] => {
		const isChoice = sameTime(strand, choice);
		const stays = isChoice || shown[i];
		const end: Step = { at: choosesAt, long: stays ? ENOUGH : 0, ink: isChoice ? "chosen" : "free" };
		if (!plays) return [end];
		const passed = AFTER_WORD + passes(i, strands.length);
		const long = (Math.min(strand.minutes, needed) / needed) * ENOUGH;
		const lengthened: Step = { at: passed, long, ink: "free" };
		const fate = fates[i];
		if (!fate) return isChoice ? [lengthened, end] : [lengthened];
		const fallsAt = passed + (fate === "service" ? SHORT : startOf(fate));
		const fallen: Step = { at: fallsAt, long: 0, ink: "free" };
		return stays ? [lengthened, fallen, end] : [lengthened, fallen];
	});
	const days = new Set([...(offer.search.days ?? []), ...offer.found.days.map(({ day }) => day)]);
	const [day = null] = days.size === 1 ? days : [];
	return {
		steps,
		day,
		turnsAt: plays && offer.search.days ? startOf("day") + LASTS.day : 0,
		asked: day ? askedOf(offer) : null,
		chosen: choice,
		choosesAt,
		falls: true,
	};
}
