# Ultra Coach

A local-first trail training planner with configurable race distance, climbing, date, and training load. The example goal is a 100-mile race with 18,000 ft of climbing. Manual planning and logging work offline; optional Strava activity sync uses server endpoints.

## What is included

- A configurable weekly plan with foundation, build, race-specific, recovery, and taper phases.
- Four to seven running days and zero to seven strength days, independently configurable.
- Automatic mileage, climbing, and strength suggestions informed by published plans, with visible baseline/time constraints and source links.
- COROS → Strava activity imports, automatic sync on opening/returning online, and recent-history baseline suggestions.
- Weekly mileage and climbing targets, effort guidance, weekend trail run/hikes, and a season chart.
- Two main kettlebell workouts plus five light support routines for upper body, trunk, ankles, and stability.
- Actual distance, elevation gain, duration, effort, and notes; workouts can be completed, edited, or skipped.
- Local storage with validated JSON backup export/import for manual device transfers.
- An installable PWA with an offline app shell, app icons, and an update prompt.
- A responsive yellow-accented interface that follows the device's light/dark setting.

## Getting started

Use Node.js 22.18+ and npm:

```sh
npm install
npm run dev
```

On Windows, use `npm.cmd` if PowerShell blocks the `npm.ps1` launcher.

Open **Set my baseline** before following the schedule. April 23, 2027 is a provisional race date. The initial 25 mi/week, 1,500 ft/week, 10-mile longest run, 16 available peak running hours, and 15 min/mi trail pace are example inputs, not an assessment of your fitness. Enter your recent training, goal, available running time, representative trail run–hike pace, frequencies, and kettlebell weights. You do not need to know your peak mileage.

New plans default to **Suggest targets for me**. The app selects a goal reference, simulates a build using your baseline, recent long run, cutbacks, available weeks, and time budget, then uses the buildable peak mileage and gain as plan targets. For 100-mile goals, the finish-focused reference is 60 mi/week (rounded from a published 58-mile example); the stronger-performance reference is 80 (also near an observational median). These are app-selected references, not proven requirements. Other distance tiers are explicitly labeled extrapolations.

The recommendation panel shows reference versus suggested peak, climbing gaps, estimated hours, main/support strength frequency, sustained-volume weeks, and sources. Time caps use `hours × 60 / trail pace`; the long-run ceiling also respects the five-hour cap at that entered pace. Strength time is additional to the running budget. Confirm that the pace represents your goal terrain. If the reference is not buildable, the app reports the gap rather than forcing a jump or asserting readiness.

**Set my own peak targets** remains available. Older saved plans migrate into manual mode to preserve their prior targets; switch to suggested mode to adopt recommendations. Existing actual workout logs remain intact.

Seven running days redistribute weekly mileage into shorter runs, including Monday and Friday recovery runs. They do not increase total mileage by themselves. Seven strength days schedule two main weighted sessions and five short, low-fatigue support routines. The recommendation is two main sessions, informed by running-strength research commonly using two to three; extra support days are an app-designed option, not evidence for seven hard lifting days. Frequency and volume decrease during taper/race preparation.

The 7% default is a planning heuristic, **not a scientifically established safe increase**. The template backs off every fourth week and uses a three-week taper for goals of at least 50 miles, two weeks otherwise, including race week. Gain progresses separately toward an editable ceiling. Partial weeks include only available dates; race mileage is separate. These choices have not been validated together as a training program.

This template does not determine race readiness or adapt automatically to injury, fatigue, or completed workouts. Exact volumes and exercise doses are app defaults. Review an aggressive hundred-mile build with an experienced coach, especially with limited training history. See [the evidence review and limitations](docs/TRAINING_SCIENCE.md), also summarized in the app.

## COROS and Strava setup

Keep the existing COROS → Strava connection. Ultra Coach reads that Strava account through OAuth; direct COROS integration requires a COROS partnership application. This implementation imports activity summaries, not watch workouts or kettlebell sets.

1. Create an app in [Strava API settings](https://www.strava.com/settings/api). Current Strava documentation requires a subscription to create an API app, and new apps initially allow the owner's account only. Review their current requirements before wider use.
2. Copy `.env.example` to `.env` and fill in `STRAVA_CLIENT_ID` and `STRAVA_CLIENT_SECRET`. Never commit these values or paste them into the UI.
3. Generate `STRAVA_SESSION_SECRET` with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Keep this private and stable across deployments; changing it requires reconnecting.
4. Set `APP_ORIGIN` to the exact app origin, including the development port, without a trailing slash. Use HTTPS in production. Configure that hostname as Strava's authorization callback domain. The callback is `/api/strava/callback`.
5. Restart/redeploy with these server variables. Choose **Connect with Strava** and authorize activity access. Live authorization requires real credentials and has not been exercised with an actual athlete account during development.

For Vercel, configure the same variables in the project's environment settings. The app shell remains prerendered; the `/api/strava/*` routes need server hosting. A static-only host cannot perform OAuth or sync. Each browser/device connects separately. Tokens are encrypted in an authenticated HttpOnly cookie, not local storage or exported backups. Token refresh, OAuth state validation, same-origin write checks, and no-store API responses are implemented.

Sync retrieves a complete snapshot of the last 180 days, paginated up to 1,000 activities. A larger result is rejected rather than silently saved partially. Repeated IDs are deduplicated; upstream edits/deletions are reflected on the next successful sync. Runs/trail runs, hikes, and weight-training records count toward their matching day/type. Other activity types remain visible but do not count as running or strength. Distance uses meters → miles; gain uses meters → feet; running uses moving time and weights use elapsed time when available.

On days with imported endurance activities, Strava supplies the distance/gain totals instead of overlapping manual entries. Personal notes remain separate; imported records do not prove that workout intent was met. The recent baseline suggestion averages the last six complete weeks, including zero-activity weeks. Check that the synced history is complete before using it.

The app checks for new data on opening, returning to the foreground, or coming back online, at most every 15 minutes; **Sync now** is also available. This is not closed-app background push. Webhooks and a durable athlete/token store would be needed for that. Disconnect revokes access and removes imported records from this device while retaining manual logs/notes. External revocation is detected on the next failed authorized sync; cached data cannot learn about it offline.

Reference: [Strava OAuth](https://developers.strava.com/docs/authentication/), [getting started](https://developers.strava.com/docs/getting-started/), [webhooks](https://developers.strava.com/docs/webhooks/), and [COROS integrations](https://support.coros.com/hc/en-us/articles/360040256531-Supported-3rd-Party-Apps).

## Commands

| Command               | Purpose                                                                          |
| --------------------- | -------------------------------------------------------------------------------- |
| `npm run dev`         | Start the development server.                                                    |
| `npm run build`       | Build and package for Vercel, including the service worker.                      |
| `npm run preview`     | Serve the production build locally.                                              |
| `npm run check`       | Check Svelte, application TypeScript, and worker TypeScript.                     |
| `npm run check:watch` | Watch application diagnostics.                                                   |
| `npm run lint`        | Check Prettier formatting and ESLint rules.                                      |
| `npm run format`      | Format the repository.                                                           |
| `npm test`            | Test plans, migration, activity conversion/deduplication, and cookie encryption. |
| `npm run test:e2e`    | Test the production app in Chrome, including offline reload and persistence.     |

Run `npm run build:preview` before end-to-end tests. This creates the production app and service worker without deployment packaging. The tests use an installed Chrome browser and start a preview server on port 5189. Screenshots are written to the ignored `test-results/` directory.

`npm run build` remains the Vercel deployment build. Its adapter creates route symlinks for the API functions. On this Windows environment, packaging fails with `EPERM` unless the OS grants symlink privileges (for example, through Developer Mode). The explicit `build:preview` path supports local production/PWA verification without changing Vercel deployment behavior. SvelteKit may print an expected “No adapter specified” warning in preview build mode because packaging is deliberately skipped.

## Install and use offline

```sh
npm run build:preview
npm run preview
```

Visit the production preview once online and wait for **Available offline**. The development server is not the offline verification target. Install using the app's install button when supported, or your browser's install menu. On iPhone, use **Share → Add to Home Screen**. Installation requires HTTPS or localhost.

The service worker precaches the app shell, bundled code, and local assets. A new version waits until you choose **Update app**. Logging and saved activities work offline using `localStorage`, separately from the app cache. New activity sync needs an online connection; OAuth and API responses are not cached by the service worker.

Logs belong to the current browser and origin. Clearing site data or using another browser will not preserve them. Export backups regularly; import them manually on another device. Import validates data and asks before replacing existing logs. Storage failures are shown visibly; unreadable stored data is preserved for recovery. Editing plan settings rebuilds targets while keeping existing log entries.

## Project structure

- `src/lib/TrainingApp.svelte`: training views, logging, backups, and install/update controls.
- `src/lib/training.ts`: typed plan generation, date helpers, exercises, and backup validation.
- `src/lib/PlanRecommendation.svelte`: goal references, buildable target suggestions, gaps, and source explanations.
- `src/lib/training.test.ts`: plan and data validation tests.
- `src/lib/StravaConnection.svelte` and `src/lib/strava.ts`: activity sync controls and normalization.
- `src/lib/server/` and `src/routes/api/strava/`: OAuth, encrypted session handling, token refresh, activity retrieval, and disconnect.
- `src/env.ts` and `.env.example`: optional private server configuration.
- `src/routes/`: prerendered entry page, shared layout, and design styles.
- `src/service-worker/`: versioned offline cache and its worker-specific TypeScript configuration.
- `static/manifest.webmanifest` and `static/icons/`: PWA identity, PNG icons, maskable icon, and favicon.
- `tests/`: production browser checks.
- `vite.config.ts`: SvelteKit, Tailwind, and Vercel adapter configuration.

## UI and contribution conventions

The stack is SvelteKit 3, Svelte 5, TypeScript, Tailwind CSS 4, and [sveltewind](https://sveltewind.com/). The layout initializes the `classic` sveltewind theme, with application styles for buttons. The root HTML selects `data-color="yellow"`. Tailwind's default `dark:` variant and the application's CSS media query follow `prefers-color-scheme`.

See sveltewind's [installation](https://sveltewind.com/getting-started/installation) and [theming](https://sveltewind.com/getting-started/theming) guides. Clone presets before customization, and keep request-specific data out of the shared theme.

Follow [AGENTS.md](./AGENTS.md): Svelte 5 conventions, arrow functions unless standard functions are required, `is`-prefixed boolean variables, and configured Prettier/ESLint rules. Run checks and relevant tests before submitting changes.
