import { theme } from 'sveltewind/theme';

// Explicit element defaults keep sveltewind wrappers consistent with the app's design.
export const configureComponentTheme = () => {
	const bases = {
		a: '[-webkit-tap-highlight-color:transparent] [text-underline-offset:4px]',
		article: '',
		aside: '',
		br: '',
		button:
			'[-webkit-tap-highlight-color:transparent] cursor-pointer [&:disabled]:cursor-default [&:disabled]:opacity-[0.4]',
		caption: '',
		details: '',
		dialog: '',
		div: '',
		footer: '',
		form: '',
		h1: 'font-semibold m-0',
		h2: 'font-semibold text-[18px] leading-[1.3] m-0',
		h3: 'font-semibold text-[14px] leading-[1.5] m-0',
		header: '',
		input:
			'[-webkit-tap-highlight-color:transparent] w-full rounded-md bg-(--page) text-(--ink) min-w-0 text-[14px] font-normal [outline-offset:2px] px-3 py-[10px] border border-solid border-(--line) [&:focus]:[outline:2px_solid_var(--accent-ink)]',
		label: 'flex flex-col gap-2 text-[12px] text-(--ink)',
		li: '',
		main: '',
		nav: '',
		option: '',
		p: 'm-0',
		progress:
			'[appearance:none] w-full h-1 block mt-5 [accent-color:var(--accent)] rounded-none bg-(--line) border-0 border-solid border-[color:currentColor] [&::-webkit-progress-bar]:bg-(--line) [&::-webkit-progress-value]:bg-(--accent) [&::-moz-progress-bar]:bg-(--accent)',
		section: '',
		select:
			'w-full min-h-11 rounded-md bg-(--page) text-(--ink) px-3 py-[10px] border border-solid border-(--line)',
		small: '',
		span: '',
		strong: 'font-semibold',
		summary: '[-webkit-tap-highlight-color:transparent] cursor-pointer',
		table: '',
		tbody: '',
		td: '',
		textarea:
			'[-webkit-tap-highlight-color:transparent] w-full rounded-md bg-(--page) text-(--ink) min-w-0 text-[14px] font-normal [outline-offset:2px] resize-y px-3 py-[10px] border border-solid border-(--line) [&:focus]:[outline:2px_solid_var(--accent-ink)]',
		th: '',
		thead: '',
		tr: '',
		ul: ''
	};
	for (const [name, classes] of Object.entries(bases)) theme.set.base(name, classes);
};
