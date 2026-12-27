import { useEffect } from "react";

/**
 * Keeps the page as tall as what can be seen of it. A phone's keyboard covers the page without
 * resizing it in some browsers, Safari among them, and would hide the button under the sentence.
 */
export function useVisibleHeight(): void {
	useEffect(() => {
		const view = window.visualViewport;
		if (!view) return;
		const { style } = document.body;
		const fit = () => {
			// Pinching in changes the view as well, and there the page must not follow.
			if (view.scale > 1.01) return;
			style.blockSize = `${view.height}px`;
			window.scrollTo(0, 0);
		};
		view.addEventListener("resize", fit);
		return () => {
			view.removeEventListener("resize", fit);
			style.blockSize = "";
		};
	}, []);
}
