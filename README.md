# Book by asking

A customer writes "me and my two boys, Tuesday around five". Their own AI searches the barber's free times, and their tap books one.

![Every free time hangs as a strand of hair. The sentence cuts them down to one, 17:20.](docs/cut.gif)

This is a focused prototype on [AI Connect](https://github.com/tensorpass/aiconnect), which lets a page use its visitors' own AI accounts. Customers can write in Arabic, Hebrew or English. The barbershop is invented, and no booking is real.

[Try it](https://book.prime-systems.co.il/ar/explained) in a wide window, or watch [the whole visit as a film](https://book.prime-systems.co.il/film.mp4), 30 seconds, no sound. Without an AI account of your own you get three free answers in 24 hours. A booking you make stays in your own browser.

## How it works

1. The page gives the AI two tools, `find_times` and `book_time`. A search runs at once. A booking waits for the customer's tap, and then the shop checks again that the time is still free.
2. With every search the AI quotes the customer's own words for the service, the day and the hour. The page keeps those words and drops the rest, so customers see how they were understood before anything is booked.
3. At `/explained`, each of those quotes also cuts away the free times it rules out.

The AI is told the shop's public facts, whether this customer may book, and any booking they already have. Their name and sign-in never reach it.

## What the first real answers got wrong

I had given the instructions and 30 sentences straight to three models, and every run got at least 29 right. Then came the first three answers from AI Connect's free model, and two of them were wrong.

**"Tuesday around five"** became Wednesday's date. I had told the model today's date and left it to count. It now gets every bookable day with its weekday and date, and copies one. If the two don't match, the search is sent back. The same sentence then came back right.

**"Me and the kids, Tuesday"** became two children, and the number sets the price. The three other models had asked how many. "Number of children unknown" is now a choice in the model's list of services, and choosing it gets the answer "ask them". I haven't seen this change with the free model yet.

Both changes give the model something to pick from, where it had a rule to remember. These were single runs, so they show what can go wrong and say nothing about how often.

## What is real

- Real: the tools (an MCP server at the page's own address), AI Connect's client, and the tap before a booking.
- From real work: the booking rules. I built a barbershop's booking app that is live on the App Store and Google Play.
- Invented: the shop, its prices and its customers.
- Stand-in: the AI you get without a site key. In the film, the AI's answer is replayed from a real run on 28 December 2026.
- Not tried yet: a customer's own ChatGPT, Claude or Gemini account, a real phone, Safari, and a real shop's database.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3010/ar/explained in a wide window and take one of the three examples. The stand-in knows only a few phrases. For a real AI, put a TensorPass site key in `.env.local`, as `.env.example` shows.

`npm run check` runs the types, the lint and the tests.

## Where to look

- `src/mcp`: the tools, and everything the AI is told
- `src/shop`: the invented shop, and the same interface for a real one on Supabase
- `src/ask`: the customer's page
- `src/account`: the strands beside it
