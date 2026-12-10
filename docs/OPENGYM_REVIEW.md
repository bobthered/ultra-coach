# openGym review and exercise media

[openGym](https://github.com/DuarteSantos8/openGym) was reviewed for guided strength sessions: movement demonstrations, repetition targets, timed work, rest intervals, and session progress. Ultra Coach implements those interactions around its existing kettlebell schedule, using Svelte 5, sveltewind, and local storage. No openGym source code was copied.

The requested scope is guided strength workouts. This does not include openGym's broader exercise catalogue, account system, routine marketplace, or platform integrations.

## License boundary

openGym's [frontend package](https://github.com/DuarteSantos8/openGym/blob/main/frontend/package.json) declares AGPL-3.0-or-later. Its exercise media has separate restrictions: the [media notice](https://github.com/DuarteSantos8/openGym/blob/main/catalogue/media/NOTICE.md) says the Gym Visual assets are licensed exclusively to openGym and cannot be extracted, redistributed, or hotlinked for another app without permission. None of those assets are used here.

## Original local illustrations

`scripts/generate-exercise-demos.mjs` draws original joint, limb, support, and kettlebell shapes on a canvas. It creates 24-frame looping GIFs and PNG posters for the 22 unique movements in `src/lib/training/strength.ts`, plus the typed asset manifest in `src/lib/components/ExerciseDemo/exercise-media.ts`.

Run `npm run assets:exercise-demos` with Chrome installed to regenerate them. Assets live in `static/exercises/` and are precached by the PWA. Static posters support reduced motion; users can pause or play each demo. The illustrations supplement exercise names and technique cues, and do not detect form or count repetitions.
