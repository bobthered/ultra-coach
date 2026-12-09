# Ultra Coach

Ultra Coach is a web app being built with SvelteKit, Svelte 5, and TypeScript, with a progressive web app (PWA) as the target. The repository currently contains the application scaffold and shared UI theme setup. Installability, a web app manifest, and offline support are not implemented yet.

## Stack

- SvelteKit and Svelte 5 with runes enabled for application code
- TypeScript and Vite
- Tailwind CSS 4 and [sveltewind](https://sveltewind.com) for components, attachments, transitions, and theming
- Prettier and ESLint
- Vercel deployment adapter

## Local development

Install a Node.js version supported by the dependencies, then use npm:

```sh
npm install
npm run dev
```

Use `npm run dev -- --open` to open the app in your browser. On Windows, use `npm.cmd` if PowerShell blocks the `npm.ps1` launcher.

| Command               | Purpose                                             |
| --------------------- | --------------------------------------------------- |
| `npm run dev`         | Start the development server.                       |
| `npm run build`       | Create a production build using the Vercel adapter. |
| `npm run preview`     | Preview the production build locally.               |
| `npm run check`       | Check Svelte and TypeScript diagnostics.            |
| `npm run check:watch` | Run diagnostics continuously.                       |
| `npm run lint`        | Check Prettier formatting and ESLint rules.         |
| `npm run format`      | Format the repository with Prettier.                |

There is no automated test suite configured yet.

## Project structure

- `src/routes/`: pages, layouts, and global `layout.css` styles.
- `src/lib/`: reusable application code and bundled assets; imported through `#lib`.
- `src/app.html`: HTML shell and initial color/mode attributes.
- `static/`: public files served without processing.
- `vite.config.ts`: SvelteKit, Tailwind, and deployment configuration.

## Sveltewind theme

The setup follows the [installation](https://sveltewind.com/getting-started/installation) and [theming](https://sveltewind.com/getting-started/theming) guides:

- `src/routes/layout.css` imports Tailwind and `sveltewind/themes/palettes.css` and scans `../../node_modules/sveltewind/dist` for utility classes. Tailwind's default `dark:` variant follows the device's `prefers-color-scheme` setting; `color-scheme: light dark` also adapts native browser controls.
- `src/routes/+layout.svelte` initializes the shared theme with `theme.set.theme(structuredClone(classic))`.
- `src/app.html` selects the `yellow` palette through `data-color`.

Import UI components from `sveltewind/components`, attachments from `sveltewind/attachments`, and transitions from `sveltewind/transitions`. To change the style, replace `classic` with another preset such as `minimal`, `sharp`, `soft`, or `studio`. Clone presets before customizing them. Keep request-specific data out of the shared theme during server rendering.

Change the root `data-color` attribute to select a palette. Light and dark styling automatically track the device setting, including changes while the page is open, without JavaScript. An in-app appearance override is not implemented yet.

## Contributing

Follow [AGENTS.md](./AGENTS.md). Use Svelte 5 conventions, arrow functions unless a standard function is required, and `is`-prefixed boolean names such as `isOpen`. Follow the configured Prettier and ESLint rules. Run `npm run check`, `npm run lint`, and `npm run build` before submitting changes.
