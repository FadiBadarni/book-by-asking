const WINDOW_MS = 60_000;

/**
 * Counts requests per address, a minute at a time. The counter it returns answers how many seconds
 * the address has to wait, 0 when it may go on. The count lives in this process: a site running on
 * several servers allows `limit` on each.
 */
export function createRateLimit(limit: number): (address: string) => number {
	let endsAt = 0;
	let counts = new Map<string, number>();
	return (address) => {
		const now = Date.now();
		if (now >= endsAt) {
			endsAt = now + WINDOW_MS;
			counts = new Map();
		}
		const count = (counts.get(address) ?? 0) + 1;
		counts.set(address, count);
		return count > limit ? Math.ceil((endsAt - now) / 1000) : 0;
	};
}
