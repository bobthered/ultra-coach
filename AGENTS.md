## Project Configuration

- **Language**: TypeScript
- **Package Manager**: npm
- **Add-ons**: prettier, eslint, tailwindcss, sveltekit-adapter, experimental

---

# Repository Guidelines

## Project Direction

Build this project as a SvelteKit progressive web app (PWA). All Svelte code must use Svelte 5 syntax and conventions, including runes where reactive state is needed. Use the npm package `sveltewind` for components, attachments, transitions, and related UI features. Prefer its supported APIs before creating custom equivalents.

## Project Structure & Module Organization

The repository currently has no application scaffold. When adding it, follow SvelteKit conventions:

- `src/routes/`: pages, layouts, and server endpoints.
- `src/lib/`: shared components, utilities, and application logic.
- `src/lib/server/`: server-only code and private integrations.
- `static/`: public assets, icons, and PWA assets.

Keep feature-specific code together and extract reusable behavior into focused modules. Place unit tests alongside the code they exercise; keep browser tests in a dedicated test directory.

## Build, Test, and Development Commands

Use npm for dependency management and commit the lockfile. No package scripts are configured yet. When scaffolding, provide and document scripts for local development, production builds, type checking, linting, formatting, and tests. Use the scripts actually defined in `package.json`; do not assume commands exist.

## Coding Style & Naming Conventions

- Write all functions as arrow functions unless a standard function is required by an API or language behavior.
- Prefix every boolean variable with `is`, using camelCase: `isOpen`, `isLoading`, and `isEnabled`.
- Use PascalCase for component filenames and camelCase for functions and other variables.
- Follow the repository's Prettier and linting rules for all code. Let Prettier control indentation and formatting; configure these tools when scaffolding.
- Keep components focused and prefer Svelte 5 patterns over legacy Svelte syntax.
- Style components and pages with Tailwind utility classes, including responsive, state, and dark-mode variants. Do not add component `<style>` blocks or inline `style` attributes. Keep global CSS limited to Tailwind imports, shared theme tokens, and document-wide resets/accessibility defaults.
- Use Tailwind shade utilities for colors (for example, `bg-gray-50 dark:bg-gray-950`, `text-gray-600 dark:text-gray-400`, and `bg-yellow-400`). Do not introduce semantic color aliases such as `--page` or `--surface`. If a custom palette is necessary, define a full 50–950 Tailwind color scale and use its shade utilities with explicit dark variants.
- Use components from `sveltewind/components` for every HTML element in application markup; use `sveltewind/icons` for icons. Do not write native HTML tags directly in pages or feature components. If sveltewind does not provide an element, create a primitive at `src/lib/components/Name/Name.svelte` following its structure: typed attributes, `$props`, bindable `element`, `isVisible`, theme/variants resolution, and a children snippet where appropriate. Only these primitive implementations may contain their underlying native tag. Framework tags such as `<script>` and `<svelte:head>`, and the required `src/app.html` document shell, are exempt.
- Preserve native semantics, accessible labels, keyboard behavior, and bindings when using component wrappers. Use bindable component props (for example, `bind:element`) rather than `bind:this` when a DOM reference is needed.

## Testing & Pull Requests

No testing framework, coverage threshold, or commit convention exists yet. Add tests for new behavior and bug fixes as tooling becomes available. Use descriptive names such as `feature.test.ts`.

Write concise, imperative commit subjects. Pull requests should explain the change, link relevant issues, list validation performed, and include screenshots for visible UI changes. Verify responsive layouts and relevant PWA behavior, including installation and offline handling when implemented. Never commit secrets; keep private configuration on the server.

## Agent Response Requirements

After every user prompt, include a suggested Git commit message in the final response. Review the current working tree and summarize all outstanding changed work, including changes from earlier prompts that remain uncommitted. Use a concise, imperative subject and add a short body when needed to cover the full scope. If there are no changes, state that no commit is needed. Suggest the message without creating a commit unless explicitly requested.

Every commit message must start with exactly one of these prefixes: `feat: `, `fix: `, or `refactor: `. Use `feat: ` for new functionality or requirements, `fix: ` for corrections, and `refactor: ` for restructuring without changing behavior. Apply this rule to both suggested messages and commits the user explicitly requests.
