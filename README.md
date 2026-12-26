# Ultra Coach

A local-first trail training planner with configurable race distance, climbing, date, and training load. The example goal is a 100-mile race with 18,000 ft of climbing. Planning, training logs, and backups work locally and offline. No subscription, account, or external activity service is required.

## What is included

- A compact bento dashboard with today's workouts, weekly totals, overall progress, HR load, race countdown, and latest activity. Cards open Day, This Week, Full Build, and Journal for detail.
- Independently toggled Overall, Mileage, Climbing, Strength, and Training Load progress lines against a flat 100% goal, with saved chart selections.
- A configurable weekly plan with foundation, build, race-specific, recovery, and taper phases.
- Four to seven running days and zero to seven strength days, independently configurable.
- Automatic mileage, climbing, and strength suggestions informed by published plans, with visible baseline/time constraints and source links.
- Weekly mileage, climbing, strength, and estimated HR-load targets, with adjustable intensity assumptions, weekly overrides, and daily scheduled progress.
- Compact weekly sessions with visible session type, distance, gain, logging controls, and expandable coaching notes; strength exercises preview in a dialog.
- Configurable weekday treadmill runs, machine incline limits, and explicitly labeled ascent estimates in local logs.
- Two main kettlebell workouts plus five light support routines for upper body, trunk, ankles, and stability.
- On **Strength**, use **Edit workout** on any plan routine (A–G). Saving replaces its movements and rounds throughout the plan. **Restore original** brings back the plan version and its previous settings. Journal entries and guides already started are preserved.
- Use **Group with next** for adjacent movements, **Include next** to extend a set, or **Wrap in set** to nest a move or set. Set the repeat count, seconds between repeats and seconds after each set. At a shared boundary the outer set controls rest. One-movement EMOM adds the break after the minute. No extra break follows the last move.
- In **Journal** or **Settings > Device & backup**, choose **Copy ChatGPT prompt**. Paste into a new chat for a plan-to-date comparison. Long prompts can also be copied in numbered parts. The prompt includes private journal notes, heart rates, guided sets, the full current schedule, and available FIT summaries and laps. GPS tracks, device identifiers and raw samples are omitted. Nothing is uploaded by this action.
- Choose **Strength > New workout** to save a circuit or EMOM on this device. Choose library exercises or name your own, set reps or seconds and weights, then start immediately or schedule with **Add workout > Add to day**. Opening a log or guide leaves the schedule unchanged. Use **Remove from day** to clear an unlogged extra. Scheduled copies and journal records survive template edits and deletion.
- In **Strength > Edit > EMOM**, choose **Whole round** under **Each minute** to put every exercise, side and repeat on one shared clock. Five movements for 20 rounds take 20 minutes. Tap **Complete round** once to log all movements and rest until the next minute. Separate set breaks are disabled. Unconfirmed rounds count as skipped.
- **One movement** keeps the original EMOM timing with one movement or side every minute. Tap **Complete** after your reps to rest until the next minute. Unconfirmed reps count as skipped. Timed movements finish automatically. The final minute includes rest.
- Guided strength circuits with 22 original animated movement illustrations, one-tap completion, optional work timers, rest timers, and local resume.
- Actual distance, elevation gain, duration, average heart rate, and notes; workouts can be completed, edited, or skipped.
- A Day page with a date picker, Today/Tomorrow/day-after-tomorrow shortcuts, full kettlebell exercise details, and shared workout logging.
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

When no race is configured, Home asks where to save training. Choose **Use a local account** to start immediately, or **Create an online account** to register or sign in when sync is enabled. Restoring an existing race takes you to the dashboard. **Explore sample plan** opens the example without confirming a race. To test a fresh start in Chrome, close all Incognito windows and open a new Incognito window. The walkthrough asks about your race first and uses your training history and available time to suggest a peak. Enter both heart rates or skip both. Review the plan before saving. **Settings > Guided setup** reopens the walkthrough with your saved values. **Set my baseline** also lets you edit the fields directly.

The initial race date is provisional. The initial 25 mi/week, 1,500 ft/week, 10-mile longest run, 16 available peak running hours, and 15 min/mi trail pace are example inputs, not an assessment of your fitness. Enter your recent training, goal, available running time, representative trail run–hike pace, frequencies, and kettlebell weights. You do not need to know your peak mileage.

New plans default to **Suggest targets for me**. The app selects a goal reference, simulates a build using your baseline, recent long run, cutbacks, available weeks, and time budget, then uses the buildable peak mileage and gain as plan targets. For 100-mile goals, the finish-focused reference is 60 mi/week (rounded from a published 58-mile example); the stronger-performance reference is 80 (also near an observational median). These are app-selected references, not proven requirements. Other distance tiers are explicitly labeled extrapolations.

The recommendation panel shows reference versus suggested peak, climbing gaps, estimated hours, main/support strength frequency, sustained-volume weeks, and sources. Time caps use `hours × 60 / trail pace`; the long-run ceiling also respects the five-hour cap at that entered pace. Strength time is additional to the running budget. Confirm that the pace represents your goal terrain. If the reference is not buildable, the app reports the gap rather than forcing a jump or asserting readiness.

**Set my own peak targets** remains available. Older saved plans migrate into manual mode to preserve their prior targets; switch to suggested mode to adopt recommendations. Existing actual workout logs remain intact.

Seven running days redistribute weekly mileage into shorter runs, including Monday and Friday recovery runs. They do not increase total mileage by themselves. Seven strength days schedule two main weighted sessions and five short, low-fatigue support routines. The recommendation is two main sessions, informed by running-strength research commonly using two to three; extra support days are an app-designed option, not evidence for seven hard lifting days. Frequency and volume decrease during taper/race preparation.

The 7% default is a planning heuristic, **not a scientifically established safe increase**. The template backs off every fourth week and uses a three-week taper for goals of at least 50 miles, two weeks otherwise, including race week. Gain progresses separately toward an editable ceiling. Partial weeks include only available dates; race mileage is separate. These choices have not been validated together as a training program.

This template does not determine race readiness or adapt automatically to injury, fatigue, or completed workouts. Exact volumes and exercise doses are app defaults. Review an aggressive hundred-mile build with an experienced coach, especially with limited training history. See [the evidence review and limitations](docs/TRAINING_SCIENCE.md), also summarized in the app.

## Managing races

Use **Settings > My races** to add a goal, switch plans or duplicate an upcoming or past race. The selected race drives the dashboard and schedule. Each race keeps its own dates, baseline, targets, strength settings and plan routine edits. Duplicating a race shifts weekly load overrides to the new training weeks. Choose a new date and review the proposed start before saving.

You have one journal, heart rate profile and personal workout library. A workout within overlapping plans counts toward each, so log it once. Schedules stay separate. Past races move to **Past races** after race day. Expand **Training history** for totals and dated journal links, or select the race to inspect its build.

## Optional accounts and MongoDB Atlas

Leave the server variables empty for local use. To enable email and password accounts, configure the following server variables in the deployment environment and redeploy. For development, copy `.env.example` to the ignored `.env` and restart the server. Keep real values out of Git and client code.

| Variable             | Value                                                                                                                                                           |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`        | Atlas connection string including URL-encoded database credentials. Limit the database user's access to the app database and allow connections from the server. |
| `MONGODB_DB`         | Database name, defaults to `ultra_coach`.                                                                                                                       |
| `BETTER_AUTH_URL`    | Canonical HTTPS origin, or the exact localhost origin during development.                                                                                       |
| `BETTER_AUTH_SECRET` | Stable random secret of at least 32 characters. Generate one privately with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.    |

Accounts use [Better Auth with MongoDB](https://better-auth.com/docs/adapters/mongo). Use a replica set for transactions. Registration is open when configured. Email verification and password recovery are not configured. Save your password in a password manager.

1. Under **Settings > Account & sync**, create an account and choose **Back up this device**. Wait for **Up to date**.
2. On another device, sign in and choose **Use account copy**. The account snapshot includes all races, the selected plan, journal, heart rates, routines, saved guide and imported activity summaries. Original FIT files and display preferences stay local. The sync limit is 4 MB per snapshot.
3. Offline edits sync after reconnecting. If two copies changed independently, export a local JSON backup first, then choose which entire copy to keep. The app does not merge conflicting edits.
4. **Sign out & keep on device** stops sync and retains both the local data and the last account backup. Only use this on a trusted device.

## Commands

| Command                         | Purpose                                                                       |
| ------------------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`                   | Start the development server.                                                 |
| `npm run build`                 | Build and package for Vercel, including the service worker.                   |
| `npm run preview`               | Serve the production build locally.                                           |
| `npm run check`                 | Check Svelte, application TypeScript, and worker TypeScript.                  |
| `npm run check:watch`           | Watch application diagnostics.                                                |
| `npm run lint`                  | Check Prettier formatting and ESLint rules.                                   |
| `npm run format`                | Format the repository.                                                        |
| `npm test`                      | Test plans, guided workouts, local logs, media, and backup migration.         |
| `npm run assets:exercise-demos` | Regenerate the original GIFs, posters, and typed media manifest using Chrome. |
| `npm run test:e2e`              | Test the production app in Chrome, including offline reload and persistence.  |

Run `npm run build:preview` before end-to-end tests. This creates the production app and service worker without deployment packaging. The tests use an installed Chrome browser plus Playwright WebKit for mobile select checks; install WebKit once with `npx playwright install webkit`. They start a preview server on port 5189. The optional `accounts.spec.ts` test uses two isolated browser contexts. Run it only with a disposable replica set, a `mongodb://127.0.0.1:` URI, database `ultra_test`, a temporary auth secret and `BETTER_AUTH_URL=http://127.0.0.1:5189` in the test environment. Screenshots are written to the ignored `test-results/` directory.

`npm run build` creates the Vercel deployment output. On Windows, the build uses directory junctions for generated API functions if Windows denies symbolic links. `npm run build:preview` deliberately skips deployment packaging for app-only verification; SvelteKit may print an expected "No adapter specified" warning in that mode.

## Install and use offline

```sh
npm run build:preview
npm run preview
```

Visit the production preview once online and wait for **Available offline**. The development server is not the offline verification target. Install using the app's install button when supported, or your browser's install menu. On iPhone, use **Share → Add to Home Screen**. Installation requires HTTPS or localhost.

The service worker precaches all pages, bundled code, and local assets. Updates download in the background and activate automatically when no workout dialog, changed settings, or storage-recovery issue is pending. While editing, the app shows an update notice and waits until those edits are saved or closed. Logging works offline using `localStorage`, separately from the app cache. Older backups with cached activity records are migrated to ordinary local journal entries, preserving totals and personal notes without double counting overlapping records. Account sync state is separate from JSON backups.

Device-only logs belong to the current browser and origin. Clearing site data removes the local copy. Export regular backups or enable account sync before moving to another device. Import validates data and asks before replacing existing logs. Storage failures are shown visibly; unreadable stored data is preserved for recovery. Editing plan settings rebuilds targets while keeping existing log entries.

## Navigation and quick actions

The installed PWA and browser windows under 960px use a bottom bar with Home, Day, Week, Build, Strength, Journal, and Settings. Wider browser windows use a sidebar. The bar leaves space for the iPhone home indicator.

Use **+** to add a workout for today. On **Day**, choose a date first to add a workout for that date. **Week** opens with your targets and schedule. Use **Jump to today** or **Mileage chart** to move through the page. **Build** links directly to mileage, progress, HR load, and all weeks.

The persistent layout detects installed mode and locks in-app zoom using the viewport configuration, pan-only [touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action), and gesture handlers. Pinch, double-tap, and Ctrl/Cmd zoom controls are suppressed in the installed app; normal panning and scrolling remain available. Ordinary browser tabs retain zoom. Browser or operating-system accessibility settings can override viewport limits, so the implementation also handles gesture events rather than relying on the viewport alone. Mobile text uses larger responsive sizes, with 16 px form controls to avoid focus-triggered magnification.

Each view is a separate prerendered route: `/` (Dashboard), `/day`, `/week` (This Week), `/build`, `/strength`, `/journal`, and `/settings`. The first document load hydrates; subsequent internal links use SvelteKit's client-side navigation without refreshing the document. Saving settings also navigates client-side. Normal URLs, direct loads, reloads, and browser history remain supported. `/week?week=3` opens the third training week; old `/?week=3` bookmarks redirect there after hydration. All seven pages and their bundled code are cached on the first successful service-worker installation, supporting both client-side navigation and direct page loads offline.

Titles use plain text, such as `Training journal · Ultra Coach`. The local Title primitive accepts a string instead of rendering a snippet inside the raw-text title element, avoiding serialized Svelte comment markers in browser tabs.

## Settings routes

The settings directory has seven focused pages.

- `/settings/setup` provides the guided walkthrough.
- `/settings/races` manages goals, templates and past training.
- `/settings/account` handles sign-in and switching between local and synced storage.

- `/settings/training`: race goal, dates, running/strength frequency, baseline, treadmill preferences, and plan targets.
- `/settings/heart-rate`: resting/max HR used for training-load calculations.
- `/settings/strength`: routine selection, circuit rounds, kettlebell weights, and rest times.
- `/settings/device`: installation, update checks, backup import/export, and recovery.

The training page groups its fields into **Race goal**, **Current training**, **Weekly routine**, **Terrain & treadmill**, and **Plan targets**, with one save action. Suggested peak mileage/climbing stay visible in a compact summary; longer planning and treadmill explanations expand on demand.

Each page has its own title, a link back to all settings, and client-side SvelteKit navigation. Values stay in the existing local data store; changing HR or strength settings does not rebuild the race plan. All subpages are prerendered and precached for direct offline loads. Older section bookmarks such as `/settings#strength-settings-title` route to the matching page. Device controls no longer repeat on training pages; storage errors retain a direct export action for data still held in memory.

## Walks, rucks, and heart-rate load

Use **Log walk / ruck** on Day for an additional session, or change **Activity** when logging a planned run. Quick tabs choose Run/Walk/Ruck and Outdoors/Treadmill. Rucks store pack weight in pounds; treadmill walks can estimate ascent from actual miles and incline. Sessions remain editable and available offline and in backups.

Configure **Settings > Heart rate & training load** (`/settings/heart-rate`) with resting and maximum HR from your COROS profile, then log duration and average HR. No perceived-effort rating is requested or stored. Older backups still import; legacy effort fields are discarded while distance, time, notes, weights, and workout progress remain.

HR load uses the published Banister TRIMP variant: `minutes * r * 0.64 * exp(1.92 * r)`, where `r = (average HR - resting HR) / (max HR - resting HR)`. For example, 60 minutes at average HR 145, resting 50, and max 190 yields **95.9 TRIMP**. This is the **average-HR fallback**. With a usable FIT trace, the app applies the same weighting to each recorded HR interval and sums the results. Timer events exclude pauses. The trace must cover at least 95% of active time with gaps no longer than 15 seconds counted as missing. Editing the imported HR or duration switches the log to the average-HR estimate. Both methods use your saved resting and maximum HR. See [TRIMP method and limits](https://www.firstbeat.com/en/science-and-physiology/training-load-and-trimp/).

Missing HR or settings leaves load unavailable without blocking workout logging. Average HR outside the resting-to-max range also leaves load unavailable rather than silently capping it. New logs save their HR reference values so later settings changes do not rewrite history. Editing a workout uses current settings if available. Existing HR logs without a reference use current settings until edited/saved.

HR describes cardiovascular load and can smooth out intervals or miss muscular/downhill stress. Rucks contribute actual miles and ascent, and pack weight stays visible alongside strength records; there is no invented pack multiplier or equivalent-mile conversion. Dedicated kettlebell sessions remain a separate strength target.

## Training-load history and goals

**Full Build** shows 12 calendar weeks of HR load, with known TRIMP totals, estimated plan targets (or saved overrides), and a table of exact values. Date navigation inspects past or future weeks. Rolling cards show the last 7 days, preceding 7 days, and the last 28 days divided by four as a weekly average. The average needs 28 calendar days since the first recorded workout; a change percentage needs 14 days, usable HR on every logged workout in both windows, and a nonzero previous total.

Unknown HR contributes no inferred load: partial totals and covered workouts/minutes are explicitly identified. Empty weeks are blank, not invented zero-load training. Completed, non-note workouts count by date, including races and work outside the current plan; skipped, rest, and future-dated work do not. Unlogged days are not confirmed rest.

The plan now prescribes **mileage, climbing, strength sessions, and HR training load** for every week. Week and Full Build display all four targets; scheduled sessions also show estimated TRIMP. Running duration uses distance and your trail pace. Strength duration uses configured circuit rounds, timed holds, rest settings, and an assumed four seconds per repetition. Recovery/taper weeks therefore change the load target alongside the scheduled work. Race-day load is included even though race miles are separate from training-mileage adherence.

**Settings > Race & training baseline > Plan targets > Training-load assumptions** lets you edit expected running and strength intensity as percentages of heart-rate reserve (HRR). Defaults are 55% running and 40% strength; recovery/shakeout runs and support circuits use 10 percentage points less, uphill sessions 10 more. These are adjustable planning assumptions, not measured intensity or a validated 100-mile TRIMP prescription. The same average-HR TRIMP formula converts expected duration and intensity into the target; actual load still requires recorded HR and duration. Kettlebell/ruck weight has no invented HR-load multiplier.

An optional **Weekly HR-load goal** overrides the inspected Monday-Sunday week, persists locally/in backups, and does not change mileage or strength prescriptions. Automatic targets accrue on scheduled workout dates. Overrides use `weekly goal * elapsed days / 7`, inclusive of today. Future weeks have no due load; completed weeks use the full goal. Leave the field blank and save to restore the estimated plan target. **Use 28-day average** copies a sufficiently complete historical weekly baseline into the field; save to apply it. There is no universal TRIMP target for a 100-mile race.

Higher TRIMP measures more cardiovascular training stress, not guaranteed fitness, readiness, or injury risk. **Check endurance progress** compares repeat sessions using min/mi, speed change, and average HR. It requires matching activity/surface/pack, similar distance and ascent, and matching recorded treadmill incline. The user must still confirm the same route, weather, and protocol; logged breaks affect pace. See [TRIMP interpretation](https://www.firstbeat.com/en/science-and-physiology/training-load-and-trimp/) and the [review of standardized HR performance monitoring](https://pmc.ncbi.nlm.nih.gov/articles/PMC9940993/).

## Control sizing

Inputs, selects, and buttons default to **3rem (48px)** on both desktop and mobile, including date fields. Explicit compact controls use the shared sveltewind `small` variant (`variants={['small']}`), which is 2.25rem (36px). Numeric fields use native number inputs with decrement/increment buttons that respect bounds and decimal steps (ruck pack buttons change by 5 lb). Kettlebell controls retain their 5 lb adjustments; the available-kettlebells list stays text because it accepts multiple weights and units. Avoid local height overrides on standard controls; multiline notes keep their natural height. Chart graphics retain their full plotting height independently of their 3rem buttons.

## Weekly view

`/week` keeps running session type, planned miles, elevation gain, and **Log workout** visible. Each session has a short description with a native **Details** disclosure for the complete coaching and treadmill instructions. Details start collapsed and support touch and keyboard operation. Strength sessions show circuit rounds and effort guidance; **View exercises** opens the assigned movement list, doses, and cues in a dialog without changing the route. Close it with the button or Escape, or start the guide directly from the preview. An open preview defers PWA update reloads.

The build chart on Week and Full Build has **Bar** and **Line** views. The last choice is saved separately in `localStorage` as `ultra-coach.chart-type.v1`, shared across both pages, and restored on reload or offline use. Both styles support selecting weeks with touch or keyboard; switching styles keeps the current selection. Line coordinates resize with the chart. Invalid/missing preferences default to bars; unavailable storage leaves the toggle usable and shows a save message. This device preference is separate from training backups.

## Progress against the plan

The dashboard links its high-level Overall and HR-load cards to the detailed charts in **Full Build**. Full Build compares training against a flat **100% reference** and an emphasized **Optimized goal zone (100% to under 150%)**. Independently toggle **Overall**, **Mileage**, **Climbing**, **Strength**, and **Training Load** to overlay any combination of lines. Distinct colors and dash patterns identify them. All five start enabled; selections persist across routes, reloads, and offline use in `ultra-coach.progress-series.v1`. This device preference is separate from backups. Select a week for exact actual, due, and full-week values for every metric.

**Overall** multiplies the actual-to-due ratios for mileage, climbing, strength, and training load without capping them. For example, 120% × 150% × 100% × 80% gives 144%. The calculation uses unrounded ratios, even for hidden chart lines. A zero on any due target makes Overall zero. Targets with nothing due are excluded. If a due training-load target has incomplete HR data, Training Load and Overall show a gap. This score compares logged work with the plan and does not measure physiological readiness.

The current week compares work recorded so far with sessions scheduled through today, inclusive. A 35-mile week with 5 miles scheduled on day one shows 100% after those 5 miles. Rest days add no scheduled target; weekend long runs become due on their dates. Automatic HR-load targets follow the same schedule; manual weekly overrides use the linear pace described above. Completed weeks use full targets, future weeks stay blank, and days without a due target have no percentage. Completed, non-note runs/strength count for mileage, climbing, and strength; HR load also counts race stress and other completed workouts within the calendar week. Treadmill ascent uses saved gain, including explicitly estimated values. Logs and plan edits recalculate charts immediately; local data remains available offline.

Progress labels use the plan-completion percentage: **Excessive** at 150% and above, **Optimized** from 100% to under 150%, **Maintaining** from 80% to under 100%, **Resuming/Performance** from 50% to under 80%, and **Decreasing** below 50%. All five ranges are shaded in light and dark mode: yellow for Decreasing, blue for Resuming/Performance, purple for Maintaining, green for Optimized, and red for Excessive. The green goal zone has a stronger outline, a prominent label, and matching status badges for the selected week. Matching status labels and swatches identify each range; **Progress categories** expands the range key. Future weeks and days without a target have no category. Labels describe completion of this app's plan, rather than a COROS training-load or fitness score.

## Day view

`/day` selects today in the device's local timezone. Previous/next controls, the date picker, and Today/Tomorrow/day-after-tomorrow links update the URL without refreshing. `/day?date=2026-12-12` can be bookmarked or shared. Invalid dates fall back to today; dates outside the plan show an empty state rather than another day's workouts. The third shortcut always selects two days from today and uses that weekday as its label (Friday shows Sunday; Saturday shows Monday). The default today refreshes on focus and once per minute across midnight.

Runs include planned distance, ascent, surface, and effort guidance. Strength sessions expand the assigned workout into exercise names, doses, sets, and technique cues. Logging uses the same session IDs as the weekly schedule and journal, so completing a workout here does not create a second record.

## Guided strength workouts

Choose **Start guided workout** from Day or the dashboard, or **Start guide** beside a strength session in This Week. New guides use circuits: complete exercise 1, then 2, then 3, and the remaining exercises before repeating the sequence for the next round. Unilateral movements guide both sides before moving on. The plan's set count supplies the default rounds; Settings can override each routine with 1-10 rounds. One circuit round is one set of every exercise. Day, Dashboard, Week, exercise previews, and new guides share this configured count. Clearing the setting restores the scheduled count. Newer Settings edits also refresh rounds in unstarted preparation without replacing its other inputs. Started guides keep their original rounds so recorded progress stays aligned. Existing saved guides retain their original ordering so their progress stays aligned with their records. If another workout is saved, a visible dialog offers to resume it or discard its progress and start the selected workout; completed journal logs remain intact.

The guided flow fills the screen on mobile and uses a centered dialog on desktop (1024px and wider). Select a movement in **Prepare workout** to edit its weight and reps or duration. During a set, open **Workout settings** to change the target for that exercise and its remaining rounds. Changing a running or paused timer preserves time already spent. Completed sets keep their original values.

**Settings → Strength workout settings** saves separate exercise targets for each routine. For example, set Goblet squat to 10 reps in routine A or Light farmer carry to 45 seconds in routine F. For one-sided exercises, the target applies to each side. The same targets appear in the plan previews and guide and inform planned duration and training load. Each exercise remembers its latest completed target. Skipped sets do not replace it.

The guide opens on **Prepare workout**, with the full exercise list and editable sets/circuit rounds, weights, rest between exercises, and rest between sets/rounds. Preparation is saved locally but does not count toward duration. Press **Begin Workout** when ready: the total timer starts then and remains visible during exercises and recovery. After each exercise, the rest countdown starts automatically and shows the next movement, its dose, and animated demo. Side-change breaks remain capped at 10 seconds.

**Settings → Strength workout settings** saves defaults separately for routines A–G. Set each exercise's weight per kettlebell, select kg or lb, choose circuit rounds, and configure rest between rounds/sets and between exercises independently (0–600 whole seconds). New routines default to pounds; existing unit choices are preserved. The **−5 lb/+5 lb** buttons change loads by five pounds, using the equivalent amount when displaying kg. Unit changes convert saved weights. Enter 0 for bodyweight or leave a weight blank to choose later. Main routines default to 90 seconds between rounds and 120 between exercises; support routines use 30 and 45. Side-change breaks are capped at 10 seconds. Settings save when a field is committed or loses focus and apply to new guides. Resumed guides retain their settings.

Weights and both rest intervals can also be changed inside a guide. Each recorded set keeps the weight and unit used at the time; the journal notes and structured backup preserve those loads. After saving the workout, the latest completed load for each exercise and the session's rest times become defaults for the next performance of that routine. Skipped exercises do not overwrite remembered loads. Newer edits on Settings take precedence over older recordings. Older guided journal records also supply remembered weights. Rest screens distinguish changing sides, recovering between rounds, and recovering before the next exercise, and all rests can be skipped.

Count your own repetitions, then press **Complete** once to confirm the target. Each exercise starts at the lower end of its prescribed range until you choose a value. Timed holds and carries provide optional start, pause, resume and reset controls. **Complete** confirms the selected duration even when using your own timer. Use **Skip set** for unfinished work. Skipped timed work retains the elapsed timer value as partial work. A finished timer never records completion automatically.

Completing the last exercise stops the total timer and automatically saves the workout to the journal, including exact elapsed milliseconds, completed/skipped sets, weights, and rest settings. The journal's minute total rounds up to whole minutes (minimum one); the notes and guided record retain the precise clock duration. HR load stays unavailable until average HR and personal HR settings are available. **Edit workout details** lets you adjust duration, average HR, or notes afterward. Saving again updates the same scheduled record, and retrying completion does not create duplicates. An entirely skipped guide does not count as a completed workout.

Progress saves on each action in local storage. Closing the guide pauses both total duration and any active exercise/rest timer; **Resume guided workout** continues the total clock without counting the closed interval. One draft is retained at a time, independently of completed logs; discard it to start a different workout. Backups include preparation, timing state, and guided records; older backups remain readable. Total duration includes rest and time spent backgrounded while a workout remains open, and freezes at the last exercise rather than counting review time. Completed drafts are cleared when closed or reloaded; their journal logs remain saved. Storage failures show a warning and retain the record in memory for backup export. Open guides defer PWA update reloads.

All 22 movements have locally cached GIFs and static posters, totaling under 1 MB. Reduced-motion preferences start with posters; **Play demo/Pause demo** provides manual control. These are original schematic illustrations, supplemented by the written technique cues. They are not recordings or automatic rep detection. The generator is `scripts/generate-exercise-demos.mjs`; `gifenc` is only a development dependency. See [the openGym review and media provenance](docs/OPENGYM_REVIEW.md).

## Deployment updates

Pushing a deployment does not replace JavaScript already running in an installed app. The persistent layout now registers the worker with `updateViaCache: 'none'`, observes both existing and newly installing workers, and checks on launch, focus, return to visibility, reconnect, and every five minutes while visible. Automatic checks are throttled to once per minute; **Check for updates** under Device & backup bypasses that throttle.

Once an update is cached, it activates and reloads the current page automatically when that window has no pending edits. Workout dialogs, changed settings, and unresolved storage issues defer the reload; saved logs remain in local storage. One previous build cache is retained for other windows finishing edits. Navigation revalidates HTML, and precaching bypasses stale HTTP responses. `vercel.json` prevents long-lived caching of the worker script and version metadata; hashed assets retain their normal immutable caching.

After deploying this fix, a previously stuck installation may need to be closed and reopened online once to receive the new update controller. No uninstall or site-data clearing is required. The production browser tests simulate two deployments using the real built worker, checking automatic activation, deferred reload, and preserved workout logs.

## Winter and treadmill training

In Settings, select the weekday surface and enter the treadmill's actual maximum incline (0–30%). New profiles start with weekday treadmill mode and an editable 12% limit; older profiles retain outdoor mode until changed. This applies Monday–Friday throughout the plan until you change it, without changing weekly mileage, strength, recovery, or taper. Weekend runs retain outdoor terrain goals, subject to safe conditions.

Treadmill sessions show an approximate distance-weighted average grade for the planned ascent, capped at the machine limit. A missing climbing target stays visible; the app does not add miles to compensate. Match workout effort rather than outdoor pace, keep recovery easy, and use cooling and fluids indoors. There is no universal 1% adjustment in this app. Keep gradually introduced outdoor descents and trail footing when conditions permit; incline running and kettlebell strength do not reproduce the full downhill/trail demand.

Logs accept the actual surface and incline. **Use incline estimate** explicitly calculates ascent from belt miles and distance-weighted average grade, and labels it as estimated in the journal. Planned ascent is never filled in as completed work. See [the evidence and limitations](docs/TRAINING_SCIENCE.md#winter-weekdays-and-treadmill-running).

## Project structure

Keep `src/lib/` free of loose files. Group shared code by purpose and use one directory per component:

- `src/lib/components/[Component]/[Component].svelte`: all UI components, such as `TrainingApp/TrainingApp.svelte` and `DayPlan/DayPlan.svelte`.
- Component-specific helpers stay alongside their component: `components/BuildChart/chart.ts` and the generated `components/ExerciseDemo/exercise-media.ts` manifest.
- `src/lib/training/`: plan generation, kettlebell exercises, guided circuit logic, saved workout settings, and colocated `*.test.ts` unit tests.
- `src/lib/state/`: persistent PWA/update state and installed-mode gesture handling.
- `src/lib/theme/`: shared sveltewind theme configuration.
- `src/lib/assets/`: bundled assets.
- `src/routes/`: prerendered pages, shared layout, and document styles.
- `src/service-worker/`: offline cache and worker-specific TypeScript configuration.
- `static/`: manifest, app icons, and original exercise GIFs/posters.
- `scripts/`: exercise-media generator.
- `tests/`: Chrome and WebKit browser checks.
- `vite.config.ts` and `vercel.json`: build, deployment, and cache configuration.

Import components with `#lib/components/Name/Name.svelte` and shared modules from their domain directories. Pure TypeScript training modules use relative `.ts` imports so Node can run their unit tests directly.

## UI and contribution conventions

The stack is SvelteKit 3, Svelte 5, TypeScript, Tailwind CSS 4, and [sveltewind](https://sveltewind.com/). Use `sveltewind/components` for HTML elements and `sveltewind/icons` for icons. Missing metadata primitives live in `src/lib/components/`, following sveltewind's typed props, element bindings, theme resolution, and snippet conventions. Native tags belong only inside approved primitives and the required document shell.

Component styling uses Tailwind utility classes; `src/lib/theme/componentTheme.ts` supplies shared sveltewind element defaults. Use `gray-*` and `yellow-*` shade utilities with explicit `dark:` variants, rather than semantic CSS color variables. `layout.css` defines a complete custom gray-50–950 scale with warm olive undertones, replacing Tailwind's cool gray values; yellow uses Tailwind's built-in scale. Global CSS otherwise contains only imports, document defaults, and accessibility resets. Do not add component style blocks or inline styles; ESLint enforces these rules. New native primitives need an explicit exception in `eslint.config.js`. The chart selects literal Tailwind height classes so its styling is included at build time.

`SelectField.svelte` combines sveltewind's native Select with its ChevronDown icon. Shared select styling removes the platform appearance, keeps room for the arrow, and matches the input border, colors, and focus outline. On mobile, selects and inputs are 48 px high with 16 px text, and standard buttons have a 48 px minimum height. The native option picker and bound string/number values are retained.

The layout clones the `classic` theme before applying the app defaults. The root HTML selects `data-color="yellow"`. Light mode uses warm gray-50 pages, white surfaces, gray-900 text, and yellow-400 accents; dark mode uses warm gray-950 pages, gray-900 surfaces, gray-100 text, and yellow-950 highlights. Tailwind's default `dark:` variant follows `prefers-color-scheme`.

See sveltewind's [installation](https://sveltewind.com/getting-started/installation) and [theming](https://sveltewind.com/getting-started/theming) guides. Clone presets before customization, and keep request-specific data out of the shared theme.

Follow [AGENTS.md](./AGENTS.md): Svelte 5 conventions, arrow functions unless standard functions are required, `is`-prefixed boolean variables, and configured Prettier/ESLint rules. Run checks and relevant tests before submitting changes.

## COROS FIT activity imports

Open **Log workout > Import activity from COROS** to attach a FIT file to that workout, or use **Journal > Import activity from COROS** for a separate activity. Choose the exported FIT file, or paste its attachment when the browser exposes it. On iPhone, COROS Copy may supply no readable attachment. To skip saving to Files, create a Shortcuts action that accepts Files with **Show in Share Sheet** enabled, runs **Base64 Encode** on **Shortcut Input**, then runs **Copy to Clipboard** on the result. Run it from the COROS FIT share sheet and paste the text into the import field. This depends on COROS sharing a file with Shortcuts.

The importer uses Garmin's official `@garmin/fitsdk`, validates file integrity, and previews activity date/title, distance in miles, ascent in feet, active duration, average HR, sport, device, and lap/record counts. Dates use the recording-local offset when exported, otherwise the current device timezone with a warning. Active timer time takes priority over elapsed time.

**Treadmill climbing** is estimated automatically when the FIT file reports zero or missing ascent. The importer adds uphill gain over each recorded distance interval, falling back to lap grades or the session average when needed. Descents do not subtract from climbing. If COROS omits grade, enter **Average incline / %** during review to calculate feet. Edit **Imported climbing / ft** to override the estimate. Positive recorded ascent takes priority, and the journal labels estimates.

Review/edit totals, choose a compatible same-date planned workout or **Additional activity**, and confirm **Import activity**. Updating an existing workout requires explicit confirmation and preserves notes/guided records. Imported totals feed the journal, daily/weekly progress, and FIT-based training load when the trace has sufficient coverage. Session distance takes priority over lap totals and recorded distance samples. An unavailable heart rate leaves load unknown. Running and walking count toward endurance goals. Recognized strength sessions count toward strength. Other sports contribute HR load only. The importer does not map strength exercise names, sets, reps, or weights to guided circuits.

Import identity and a SHA-256 digest prevent exact duplicates and same-start/sport re-exports, including after backup restore or normal log edits. The original FIT file, including any GPS and sensor data, is kept on this device in IndexedDB. Open **FIT charts & data** in the preview, Journal, or workout log to inspect charts and browse every decoded message group. JSON backups carry totals and import identity. To restore charts on another device or for an older import, reopen the exact original file and choose **Refresh FIT data**. This also enables sample-based load for older imports when sufficient heart-rate data is present and the saved HR and duration still match. Imports work offline after the app is cached. FIT files must contain one completed session and be at most 10 MB; TCX, CSV, multisport, course, and planned-workout files are not supported. Keep personal exports out of Git: root-level `*.fit` files are ignored; tests generate synthetic FIT data.
