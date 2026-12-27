import type { Size } from "./timeline.ts";

/** A piece of a cut strand on its way to the floor, or lying there. */
interface Clipping {
	long: number;
	/** How far its middle stands off the line between its ends. */
	bend: number;
	/** Its middle as it was cut, upright. */
	from: { x: number; y: number };
	/** Where it comes to lie: how high over the floor, and how far turned from lying flat. */
	to: { x: number; over: number; turn: number };
	since: number;
	lasts: number;
}

/** What a strand falls into, and how long the shortest piece is, in the page's unit. */
const PIECE = 118;
const SHORTEST = 34;
/** The heap is kept as its height over every so many units of the floor. */
const BIN = 8;
const LAYER = 0.5;
const WIDE = 1.3;
const RIM = 0.6;
const UPRIGHT = Math.PI / 2;
const SWEEP = 620;

/** What a drawing of the pieces needs to know. */
interface Moment {
	size: Size;
	now: number;
	still: boolean;
	ink: string;
	ground: string;
}

/** Set turns in place of chance, so the same cut always falls the same way. */
function turns() {
	let drawn = 0;
	return () => {
		drawn += 1;
		const value = Math.sin(drawn * 12.9898) * 43758.5453;
		return value - Math.floor(value);
	};
}

/** The clippings of a visit, which fall to the floor, pile up there and are swept away. All in the page's unit. */
export function createClippings() {
	const chance = turns();
	const any = (from: number, to: number) => from + chance() * (to - from);
	let lying: Clipping[] = [];
	let heap: number[] = [];
	let swept = Number.POSITIVE_INFINITY;

	function rest(x: number, long: number, turn: number): number {
		const half = (long / 2) * Math.abs(Math.cos(turn));
		const bins = Array.from(
			{ length: Math.max(1, Math.ceil((2 * half) / BIN)) },
			(_, i) => Math.floor((x - half) / BIN) + i,
		);
		const under = bins.map((bin) => heap[bin] ?? 0);
		const height = under.reduce((sum, each) => sum + each, 0) / bins.length;
		for (const bin of bins) if (bin >= 0) heap[bin] = (heap[bin] ?? 0) + LAYER;
		return height + (long / 2) * Math.abs(Math.sin(turn)) * 0.8;
	}

	return {
		/** Cuts a hanging strand between two heights, and lets what was there fall. */
		drop(
			{ x, top, bottom }: { x: number; top: number; bottom: number },
			{ floor, width }: Size,
			now: number,
		) {
			for (let y = top; bottom - y > 2; ) {
				const left = bottom - y;
				const long = left < SHORTEST + PIECE ? left : any(PIECE * 0.55, PIECE);
				const middle = y + long / 2;
				const turn = any(-0.17, 0.17) + (any(0, 1) < 0.5 ? 0 : Math.PI);
				const to = Math.min(width - long / 2, Math.max(long / 2, x + any(-46, 46)));
				const over = rest(to, long, turn);
				lying.push({
					long,
					bend: any(-0.07, 0.07) * long,
					from: { x, y: middle },
					to: { x: to, over, turn },
					since: now,
					lasts: 190 + 25 * Math.sqrt(Math.max(0, floor - over - middle)),
				});
				y += long;
			}
		},

		/** Sweeps away what lies there. */
		sweep(now: number) {
			if (lying.length > 0 && now < swept) swept = now;
			heap = [];
		},

		/** Draws every piece where it is at that moment, and tells whether any of them still moves. */
		draw(
			context: CanvasRenderingContext2D,
			{ size: { unit, width, floor }, now, still, ink, ground }: Moment,
		): boolean {
			const broom = (now - swept) / SWEEP;
			if (broom >= 1 || (broom >= 0 && still)) {
				lying = lying.filter(({ since }) => since > swept);
				swept = Number.POSITIVE_INFINITY;
			}
			const edge = broom > 0 && broom < 1 ? width * (1 - broom * broom) - width * 0.12 * broom : null;
			let moving = edge !== null;
			for (const { long, bend, from, to, since, lasts } of lying) {
				const t = still ? 1 : Math.min(1, (now - since) / lasts);
				if (t < 1) moving = true;
				const fallen = t ** 1.75;
				const y = from.y + (floor - to.over - from.y) * fallen;
				const turn = UPRIGHT + (to.turn - UPRIGHT) * t * t * (3 - 2 * t);
				let x = from.x + (to.x - from.x) * t;
				if (edge !== null && since <= swept) x = Math.min(x, edge + ((to.x * 7) % 60));
				const [dx, dy] = [(Math.cos(turn) * long) / 2, (Math.sin(turn) * long) / 2];
				context.beginPath();
				context.moveTo((x - dx) * unit, (y - dy) * unit);
				context.quadraticCurveTo(
					(x - (dy / long) * bend * 4) * unit,
					(y + (dx / long) * bend * 4) * unit,
					(x + dx) * unit,
					(y + dy) * unit,
				);
				// A rim of the ground's colour keeps each piece apart from those it lies on.
				context.strokeStyle = ground;
				context.lineWidth = (WIDE + 2 * RIM) * unit;
				context.stroke();
				context.strokeStyle = ink;
				context.lineWidth = WIDE * unit;
				context.stroke();
			}
			return moving;
		},
	};
}
