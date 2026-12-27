type Ink = "free" | "chosen" | "booked";

/** What a strand becomes at a moment of a scene. */
export interface Step {
	/** In milliseconds from the start of the scene. */
	at: number;
	/** In the page's unit: UNCUT as it grows by itself, and nothing once it is cut at the root. */
	long: number;
	ink: Ink;
}

/** A strand as it hangs. Its lengths and widths are in the page's unit, its times in milliseconds. */
export interface Hanging {
	/** Where it hangs on the line of time, in minutes. */
	at: number;
	/** How much longer its uncut end is than the others', and how far it leans: hair nobody cut is never even. */
	uneven: number;
	leans: number;
	/** The length it goes to, the one it grows from, and since when. */
	long: number;
	from: number;
	since: number;
	ink: Ink;
	/** Since when it is the chosen one, which grows thick. */
	inked: number;
	/** The last push it got, which dies away. */
	push: number;
	pushed: number;
}

/** What a strand looks like at a moment. */
interface Look {
	x: number;
	long: number;
	/** How far the comb pulls its end aside. */
	pulled: number;
	/** 0 with all days in view, 1 with a single one. */
	near: number;
	colour: string;
	unit: number;
	now: number;
	still: boolean;
}

export const UNCUT = Number.POSITIVE_INFINITY;
/** What is left of a strand that is cut at the root. */
export const STUB = 6;
const GROWING = 620;
export const THICKENS = 300;
/** From this length on a strand swings and leans as far as it can. */
const FULL = 420;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
export const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A new strand, about to grow. Its place among the others gives it its shape, so it is the same on every visit. */
export const newStrand = (at: number, i: number): Hanging => ({
	at,
	uneven: 9 * Math.sin(i * 0.61) + 7 * Math.sin(i * 2.3) + 5 * Math.sin(i * 5.1),
	leans: 11 * Math.sin(i * 0.19 + 1) + 4 * Math.sin(i * 1.7),
	long: 0,
	from: 0,
	since: 0,
	ink: "free",
	inked: 0,
	push: 0,
	pushed: 0,
});

/** How long a strand is at a moment, in a room that is so high. It grows with time and is cut at once. */
export function lengthOf({ long, from, since, uneven }: Hanging, room: number, now: number, still: boolean) {
	const [to, had] = [Math.min(long, room + uneven), Math.min(from, room + uneven)];
	return still || had >= to ? to : mix(had, to, ease((now - since) / GROWING));
}

/** Changes a strand, and returns the two heights between which it was cut, if it was. */
export function change(strand: Hanging, { long, ink }: Step, room: number, now: number, still: boolean) {
	const had = lengthOf(strand, room, now, still);
	const has = Math.min(had, long);
	const cut = had - has > 1;
	if (cut) Object.assign(strand, { pushed: now, push: ((Math.round(strand.at / 4) % 7) - 3) * 3 });
	if (strand.ink === "free" && ink !== "free") strand.inked = now;
	Object.assign(strand, { long, from: has, since: now, ink });
	return cut ? { top: has, bottom: had } : null;
}

/** How far a strand's end is off its place: what is left of its last push, and the pull of the comb. */
function swingOf({ push, pushed }: Hanging, { long, pulled, now, still }: Look) {
	if (still) return 0;
	const age = (now - pushed) / 1000;
	return (push * Math.exp(-age * 3.4) * Math.sin(age * 12) + pulled) * Math.min(1, long / FULL);
}

function widthOf({ ink, inked }: Hanging, { near, now, still }: Look) {
	const thick = ink === "free" ? 0 : still ? 1 : ease((now - inked) / THICKENS);
	return mix(mix(2.4, 4, near), mix(6, 14, near), thick);
}

/** Draws a strand from the top edge down, to a thin end or, once it is cut to a length, to a straight one. */
export function drawStrand(brush: CanvasRenderingContext2D, strand: Hanging, look: Look) {
	const { x, long, colour, unit } = look;
	const uncut = strand.long === UNCUT;
	const tip = Math.max(long, STUB);
	const leans = uncut ? strand.leans * Math.min(1, long / FULL) ** 2 : 0;
	const end = x + leans + swingOf(strand, look);
	const half = widthOf(strand, look) / 2;
	const point = uncut && long > STUB ? half * 0.35 : half;
	brush.fillStyle = colour;
	brush.beginPath();
	brush.moveTo((x - half) * unit, 0);
	brush.quadraticCurveTo((x - half) * unit, (tip / 2) * unit, (end - point) * unit, tip * unit);
	brush.lineTo((end + point) * unit, tip * unit);
	brush.quadraticCurveTo((x + half) * unit, (tip / 2) * unit, (x + half) * unit, 0);
	brush.fill();
}
