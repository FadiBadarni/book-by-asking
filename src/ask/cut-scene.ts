import type { Landing } from "./targets.ts";

/**
 * The cut: the words that settled nothing drop out of the sentence, and the ones that stay move to
 * the lines they settled. It is shown in full once; after that only the closing is, since a customer
 * who has seen it is waiting for the times.
 */
const FULL = { release: 90, fall: 340, rest: 110, close: 300 };
const BRIEF = { release: 0, fall: 200, rest: 0, close: 180 };

const DROP = "cubic-bezier(0.11, 0, 0.5, 0)";
const CLOSE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

/** Set turns, so the same sentence always falls the same way. */
const TURNS = [-7, 4, 9, -3, 6, -9, 2, -5, 8, -2];

export interface CutScene {
	stage: HTMLElement;
	/** The words in reading order, each with where it lands in the lines, or null when it falls. */
	words: { element: HTMLElement; to: Landing | null }[];
	brief: boolean;
}

interface Fallen {
	from: number;
	to: number;
	height: number;
}

/** How far a word falls to rest on the floor, or a little into the words already there. */
function fallOf(word: DOMRect, floor: number, heap: Fallen[]): number {
	const under = heap
		.filter(({ from, to }) => from < word.right && to > word.left)
		.map(({ height }) => height);
	const height = Math.max(0, ...under);
	heap.push({ from: word.left, to: word.right, height: height + word.height * 0.3 });
	return floor - height - word.bottom + word.height * 0.2;
}

/** Plays the cut to its end. The page then swaps the sentence for the lines. */
export async function playCut({ stage, words, brief }: CutScene, signal: AbortSignal): Promise<void> {
	const { release, fall, rest, close } = brief ? BRIEF : FULL;
	const floor = stage.getBoundingClientRect().bottom;
	const falling = words
		.filter(({ to }) => !to)
		.map(({ element }) => ({ element, box: element.getBoundingClientRect() }))
		.sort((a, b) => b.box.bottom - a.box.bottom || b.box.right - a.box.right);
	const heap: Fallen[] = [];

	const playing = falling.map(({ element, box }, i) => {
		const turn = TURNS[i % TURNS.length] ?? 0;
		const landed = `translate(${turn}px, ${fallOf(box, floor, heap)}px) rotate(${turn}deg)`;
		const cut = { transform: "none", color: "var(--fallen)", offset: 0.01, easing: DROP };
		return element.animate([{ transform: "none" }, cut, { transform: landed, color: "var(--fallen)" }], {
			delay: falling.length > 1 ? (i * release) / (falling.length - 1) : 0,
			duration: fall,
			fill: "both",
		});
	});

	const closesAt = falling.length > 0 ? release + fall + rest : 0;
	for (const { element, to } of words) {
		if (!to) continue;
		const box = element.getBoundingClientRect();
		const move = `translate(${to.box.right - box.right}px, ${to.box.bottom - box.bottom}px) scale(${to.scale})`;
		playing.push(
			element.animate([{ transform: "none" }, { transform: move }], {
				delay: closesAt,
				duration: close,
				easing: CLOSE,
				fill: "both",
			}),
		);
	}

	const finish = () => {
		for (const animation of playing) animation.finish();
	};
	signal.addEventListener("abort", finish, { once: true });
	await Promise.all(playing.map(({ finished }) => finished)).catch(() => {});
	signal.removeEventListener("abort", finish);
}
