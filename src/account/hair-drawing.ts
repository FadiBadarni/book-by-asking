import type { LocalDay, ShopFacts } from "../shop/types.ts";
import { createClippings } from "./clippings.ts";
import type { Scene } from "./hair-scene.ts";
import {
	change,
	drawStrand,
	ease,
	type Hanging,
	lengthOf,
	mix,
	newStrand,
	STUB,
	type Step,
	THICKENS,
	UNCUT,
} from "./hanging.ts";
import type { Strand } from "./strands.ts";
import { createTimeline, MARGIN, placeOf, type Size, type View } from "./timeline.ts";

/** In the page's unit: the room under the floor for its lettering, and the least between it and a strand. */
const UNDER_FLOOR = 34;
const ABOVE_FLOOR = 42;
const FIGURES = 146;
const UNDER_STRAND = 22;
/** In milliseconds: from one view to another, a pass of the comb, from its start to the next, and the last swing. */
const TURNS = 640;
const COMB = 1000;
const COMB_AGAIN = 1900;
const SETTLES = 1700;

const smooth = (t: number) => {
	const x = Math.min(1, Math.max(0, t));
	return x * x * (3 - 2 * x);
};

/** How far a comb pulls a strand aside, by how much of its pass has gone since it reached the strand. */
function pullOf(passed: number) {
	if (passed < 0 || passed > 1) return 0;
	const [pulls, slips] = [0.1, passed - 0.1];
	return 34 * (passed < pulls ? passed / pulls : Math.exp(-slips * 5) * Math.cos(slips * 15));
}

/**
 * Draws the shop's free time as strands that hang from the top edge, and what is cut from them. It
 * keeps drawing only while something moves. With `still`, every change jumps to its end.
 */
export function createHairDrawing(
	canvas: HTMLCanvasElement,
	calendar: readonly LocalDay[],
	facts: Pick<ShopFacts, "open">,
	still: boolean,
) {
	const context = canvas.getContext("2d");
	const timeline = createTimeline(facts, calendar);
	const clippings = createClippings();
	const styles = getComputedStyle(canvas);
	const colour = (name: string) => styles.getPropertyValue(name).trim();
	const inks = { free: colour("--hair"), chosen: colour("--red"), booked: colour("--blue") };
	const [fallen, words, ground] = [colour("--fallen"), colour("--ash"), colour("--ground")];

	/** The strands by their day and time, in the order of the line. */
	let hair = new Map<string, Hanging>();
	let view = { from: timeline.viewOf(null), to: timeline.viewOf(null), since: 0 };
	let scene: Scene | null = null;
	let began = 0;
	let ahead: { strand: Hanging; step: Step }[] = [];
	let combing = false;
	let combed = Number.NEGATIVE_INFINITY;
	let frame = 0;
	let busyUntil = 0;

	const busyFor = (now: number, long: number) => {
		busyUntil = Math.max(busyUntil, now + long);
	};

	/** A hundredth of the canvas's type size is the page's unit, which follows the size of the screen. */
	function sizeNow(): Size {
		const unit = Number.parseFloat(styles.fontSize) / 100 || 1;
		return { unit, width: canvas.clientWidth / unit, floor: canvas.clientHeight / unit - UNDER_FLOOR };
	}

	function viewAt(now: number): View {
		const t = still ? 1 : smooth((now - view.since) / TURNS);
		const { from, to } = view;
		return {
			left: mix(from.left, to.left, t),
			right: mix(from.right, to.right, t),
			near: mix(from.near, to.near, t),
		};
	}

	function apply(strand: Hanging, step: Step, now: number) {
		const size = sizeNow();
		const cut = change(strand, step, size.floor - ABOVE_FLOOR, now, still);
		if (cut && scene?.falls) clippings.drop({ x: placeOf(strand.at, viewAt(now), size), ...cut }, size, now);
	}

	function hang(brush: CanvasRenderingContext2D, seen: View, size: Size, now: number) {
		for (const strand of [...hair.values()].sort(
			(a, b) => Number(a.ink !== "free") - Number(b.ink !== "free"),
		)) {
			const x = placeOf(strand.at, seen, size);
			if (x < -20 || x > size.width + 20) continue;
			const long = lengthOf(strand, size.floor - ABOVE_FLOOR, now, still);
			const share = (x - MARGIN) / (size.width - 2 * MARGIN);
			drawStrand(brush, strand, {
				x,
				long,
				pulled: pullOf((now - combed) / COMB - share * 0.72),
				near: seen.near,
				colour: long <= STUB ? fallen : inks[strand.ink],
				unit: size.unit,
				now,
				still,
			});
		}
	}

	/** Writes the offered time at the end of its strand. */
	function write(brush: CanvasRenderingContext2D, seen: View, size: Size, now: number) {
		const strand = [...hair.values()].find(({ ink, long }) => ink !== "free" && long > 0);
		if (!scene?.chosen || !strand) return;
		const shown = still ? 1 : ease((now - began - scene.choosesAt) / THICKENS);
		if (shown === 0) return;
		const { unit, width, floor } = size;
		brush.font = `700 ${FIGURES * unit}px ${colour("--figures")}`;
		brush.textAlign = "center";
		brush.textBaseline = "alphabetic";
		brush.fillStyle = inks[strand.ink];
		brush.globalAlpha = shown;
		const text = brush.measureText(scene.chosen.time);
		const half = text.width / 2 / unit;
		const x = Math.min(width - MARGIN - half, Math.max(MARGIN + half, placeOf(strand.at, seen, size)));
		const top = lengthOf(strand, floor - ABOVE_FLOOR, now, still) + UNDER_STRAND - (1 - shown) * 18;
		brush.fillText(scene.chosen.time, x * unit, top * unit + text.actualBoundingBoxAscent);
		brush.globalAlpha = 1;
	}

	/** Draws the moment, and tells whether anything is still falling. */
	function draw(now: number): boolean {
		if (!context) return false;
		const size = sizeNow();
		const seen = viewAt(now);
		const ratio = canvas.width / Math.max(1, canvas.clientWidth);
		context.setTransform(ratio, 0, 0, ratio, 0, 0);
		context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
		timeline.draw(context, {
			view: seen,
			size,
			day: scene?.day ?? null,
			asked: scene?.asked ?? null,
			inks: { asked: inks.free, line: fallen, words },
			family: styles.fontFamily,
		});
		const falling = clippings.draw(context, { size, now, still, ink: fallen, ground });
		hang(context, seen, size, now);
		write(context, seen, size, now);
		return falling;
	}

	/** Moves to the scene's day, or back to all of them. */
	function turn({ day }: Scene, now: number) {
		const to = timeline.viewOf(day);
		if (to.left === view.to.left && to.right === view.to.right) return;
		view = { from: viewAt(now), to, since: now };
		busyFor(now, TURNS + 100);
	}

	function run() {
		cancelAnimationFrame(frame);
		const now = performance.now();
		const due = ahead.filter(({ step }) => began + step.at <= now);
		ahead = ahead.filter(({ step }) => began + step.at > now);
		for (const { strand, step } of due) apply(strand, step, now);
		if (due.length > 0) busyFor(now, SETTLES);
		if (scene && now >= began + scene.turnsAt) turn(scene, now);
		if (combing && now > combed + COMB_AGAIN) {
			combed = now;
			busyFor(now, COMB_AGAIN);
		}
		const falling = draw(now);
		if (falling || ahead.length > 0 || combing || now < busyUntil) frame = requestAnimationFrame(run);
	}

	const redraw = () => {
		const ratio = devicePixelRatio || 1;
		canvas.width = Math.round(canvas.clientWidth * ratio);
		canvas.height = Math.round(canvas.clientHeight * ratio);
		draw(performance.now());
	};
	const watching = new ResizeObserver(redraw);
	watching.observe(canvas);
	// Lettering on a canvas does not change by itself once its typeface has arrived.
	document.fonts.ready.then(redraw);

	return {
		/** Plays a scene on the given strands. Those that hung before go on from where they are. */
		play(strands: readonly Strand[], next: Scene) {
			hair = new Map(
				strands.map(({ day, time }, i) => {
					const name = `${day} ${time}`;
					return [name, hair.get(name) ?? newStrand(timeline.at(day, time), i)];
				}),
			);
			scene = next;
			began = performance.now();
			ahead = [...hair.values()].flatMap((strand, i) =>
				(next.steps[i] ?? []).map((step) => ({ strand, step })),
			);
			if (ahead.some(({ step }) => step.long === UNCUT)) clippings.sweep(began);
			run();
		},

		/** A comb goes through the strands for as long as the AI reads. */
		comb(on: boolean) {
			if (still || on === combing) return;
			combing = on;
			run();
		},

		stop() {
			cancelAnimationFrame(frame);
			watching.disconnect();
		},
	};
}
