# JRides

A ride-hailing demo for Cape Town. Book a ride as a rider, or go online and take requests as a driver, with no sign-up.

> **This is a demo.** No real rides or payments happen. Every driver, trip and card is sample data that lives in your browser, and nothing is sent to a server.

![JRides: book a ride around Cape Town](jride-demo/public/og-image.png)

## Try it

Open the app and pick **Try as rider** or **Try as driver**.

- **As a rider:** choose a pickup and a drop-off from 22 places around Cape Town, pick a ride type and request it. The nearest free driver of that type is matched in a few seconds, drives to you, then takes you to your drop-off. Rate the trip at the end, and find it in Activity with your past trips.
- **As a driver:** go online and a sample rider sends you a request a few seconds later. Accept it to run the trip; today's earnings and trip count update when it ends.
- **Payments:** pay with the demo Visa to see a paid ride, or choose the demo Mastercard to see a declined payment. You never enter card details.

Your trips and profile changes are saved in your browser, so they survive a refresh.

## How it works

There is no backend. A small data layer in [`jride-demo/src/data/`](jride-demo/src/data/) stands in for one:

- **Seed data** (`seed/`): two demo personas, 10 drivers with vehicles and positions, 22 Cape Town places and about 50 past trips, generated the same way every time.
- **Store** (`store.ts`): keeps the data in memory and saves it to `localStorage`.
- **Demo service** (`service.ts`): the API the screens call, covering profiles, rides, driver matching, driver locations and payments. Each call waits a short, random time so loading states show.

Fares come from [`fare.ts`](jride-demo/src/lib/fare.ts): a base fare plus distance and time, a surge multiplier when few drivers are nearby, and a booking fee, priced in rand.

The only network requests are map tiles from [OpenStreetMap](https://www.openstreetmap.org/copyright).

## Tech stack

React 18, TypeScript and Vite 5, styled with Tailwind CSS and shadcn/ui. Maps use Leaflet with OpenStreetMap tiles. Tests use Vitest and Testing Library. Hosted on Netlify.

## Run it locally

You need Node.js 22.

```sh
cd jride-demo
npm install
npm run dev
```

Then open the address Vite prints. No environment variables or API keys are needed.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the dev server |
| `npm test` | Runs the unit tests |
| `npm run lint` | Lints the code |
| `npm run typecheck` | Type-checks the app and tests |
| `npm run build` | Builds the site into `dist/` |

GitHub Actions runs lint, type-check, tests and build on every pull request.

## Deploying

[`netlify.toml`](netlify.toml) builds the app from `jride-demo/` and serves `index.html` for every route, so links to any screen work.
