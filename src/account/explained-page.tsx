"use client";

import { BookingPage, type PageData } from "../ask/booking-page.tsx";
import { Account } from "./account.tsx";
import styles from "./explained-page.module.css";

/** The page as a phone shows it, with the account of it beside it where the screen has room. */
export function ExplainedPage(data: PageData) {
	return (
		<BookingPage
			{...data}
			path="/explained"
			around={(page, visit) => (
				<div className={styles.pair}>
					<div className={styles.page}>{page}</div>
					<p className={styles.label} lang="en" dir="ltr">
						Prototype with an invented shop.
					</p>
					<Account {...visit} />
				</div>
			)}
		/>
	);
}
