# Ultra Coach

A local-first training journal for a 100-mile trail race with 18,000 ft of climbing. Plan the running, build strength with kettlebells, and record actual work on your device. No account, backend, or cloud sync is required.

## What is included

- A configurable weekly plan with foundation, build, race-specific, recovery, and taper phases.
- Five running days, two kettlebell sessions, and two rest days in normal training weeks.
- Weekly mileage and climbing targets, effort guidance, weekend trail run/hikes, and a season chart.
- Two detailed kettlebell workouts for climbing force, downhill control, calf strength, and trunk stability.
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

Open **Set my baseline** before following the schedule. April 23, 2027 is a provisional race date. The initial 25 mi/week, 1,500 ft/week, and 10-mile longest run are example inputs, not an assessment of your fitness. Enter your consistent recent training, race date, desired mileage ceiling, and available kettlebell weights.

The plan grows build-week mileage by roughly 7%, rounded to whole miles, backs off every fourth week, and tapers for three weeks including race week. Gain progresses independently. Peak mileage is a ceiling: short builds and lower baselines will not be forced to reach it. First/last partial weeks include only available dates. Race mileage is excluded from training totals.

This template does not determine race readiness or adapt automatically to injury, fatigue, or completed workouts. Exact volumes and exercise doses are app defaults. Review an aggressive hundred-mile build with an experienced coach, especially with limited training history. The app includes sources and detailed workout guidance.

## Commands

| Command               | Purpose                                                                      |
| --------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`         | Start the development server.                                                |
| `npm run build`       | Build and package for Vercel, including the service worker.                  |
| `npm run preview`     | Serve the production build locally.                                          |
| `npm run check`       | Check Svelte, application TypeScript, and worker TypeScript.                 |
| `npm run check:watch` | Watch application diagnostics.                                               |
| `npm run lint`        | Check Prettier formatting and ESLint rules.                                  |
| `npm run format`      | Format the repository.                                                       |
| `npm test`            | Test plan calculations and backup validation.                                |
| `npm run test:e2e`    | Test the production app in Chrome, including offline reload and persistence. |

Run `npm run build` before end-to-end tests. The tests use an installed Chrome browser and start a preview server on port 5189. Screenshots are written to the ignored `test-results/` directory.

## Install and use offline

```sh
npm run build
npm run preview
```

Visit the production preview once online and wait for **Available offline**. The development server is not the offline verification target. Install using the app's install button when supported, or your browser's install menu. On iPhone, use **Share → Add to Home Screen**. Installation requires HTTPS or localhost.

The service worker precaches the app shell, bundled code, and local assets. A new version waits until you choose **Update app**. Logging works offline because it uses `localStorage`, separately from the app cache. No external fonts or runtime content services are required.

Logs belong to the current browser and origin. Clearing site data or using another browser will not preserve them. Export backups regularly; import them manually on another device. Import validates data and asks before replacing existing logs. Storage failures are shown visibly; unreadable stored data is preserved for recovery. Editing plan settings rebuilds targets while keeping existing log entries.

## Project structure

- `src/lib/TrainingApp.svelte`: training views, logging, backups, and install/update controls.
- `src/lib/training.ts`: typed plan generation, date helpers, exercises, and backup validation.
- `src/lib/training.test.ts`: plan and data validation tests.
- `src/routes/`: prerendered entry page, shared layout, and design styles.
- `src/service-worker/`: versioned offline cache and its worker-specific TypeScript configuration.
- `static/manifest.webmanifest` and `static/icons/`: PWA identity, PNG icons, maskable icon, and favicon.
- `tests/`: production browser checks.
- `vite.config.ts`: SvelteKit, Tailwind, and Vercel adapter configuration.

## UI and contribution conventions

The stack is SvelteKit 3, Svelte 5, TypeScript, Tailwind CSS 4, and [sveltewind](https://sveltewind.com/). The layout initializes the `classic` sveltewind theme, with application styles for buttons. The root HTML selects `data-color="yellow"`. Tailwind's default `dark:` variant and the application's CSS media query follow `prefers-color-scheme`.

See sveltewind's [installation](https://sveltewind.com/getting-started/installation) and [theming](https://sveltewind.com/getting-started/theming) guides. Clone presets before customization, and keep request-specific data out of the shared theme.

Follow [AGENTS.md](./AGENTS.md): Svelte 5 conventions, arrow functions unless standard functions are required, `is`-prefixed boolean variables, and configured Prettier/ESLint rules. Run checks and relevant tests before submitting changes.
