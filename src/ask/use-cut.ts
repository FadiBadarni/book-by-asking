import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { playCut } from "./cut-scene.ts";
import type { Word } from "./heard.ts";
import { wantsStillness } from "./motion.ts";
import { landingsIn } from "./targets.ts";

/** Before the cut and during it, while the cut words are swept away, and after. */
type Cut = "ahead" | "sweeping" | "done";

/** Cuts the sentence once its words are read. `again` readies it for the next sentence. */
export function useCut(stage: RefObject<HTMLElement | null>, ready: boolean, words: Word[] | null) {
	const [cut, setCut] = useState<Cut>("ahead");
	const seen = useRef(false);
	const skip = useRef<AbortController>(null);
	const read = useRef(words);
	read.current = words;

	useLayoutEffect(() => {
		if (!ready || cut !== "ahead" || !stage.current) return;
		if (!read.current || wantsStillness()) return setCut("done");
		const playing = new AbortController();
		skip.current = playing;
		const landings = landingsIn(stage.current, read.current);
		const elements = [...stage.current.querySelectorAll<HTMLElement>("[data-word]")];
		playCut(
			{
				stage: stage.current,
				words: elements.map((element, i) => ({ element, to: landings[i] ?? null })),
				brief: seen.current,
			},
			playing.signal,
		).then(() => {
			seen.current = true;
			setCut("sweeping");
		});
		return () => playing.abort();
	}, [ready, cut, stage]);

	return {
		cut,
		skip: () => skip.current?.abort(),
		swept: () => setCut("done"),
		again: () => setCut("ahead"),
	};
}
