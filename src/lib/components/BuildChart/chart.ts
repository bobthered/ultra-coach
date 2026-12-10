// Literal utilities let Tailwind include chart heights without inline styles.
const heights = [
	'h-[3%]',
	'h-[5%]',
	'h-[10%]',
	'h-[15%]',
	'h-[20%]',
	'h-[25%]',
	'h-[30%]',
	'h-[35%]',
	'h-[40%]',
	'h-[45%]',
	'h-[50%]',
	'h-[55%]',
	'h-[60%]',
	'h-[65%]',
	'h-[70%]',
	'h-[75%]',
	'h-[80%]',
	'h-[85%]',
	'h-[90%]',
	'h-[95%]',
	'h-[100%]'
] as const;

export const chartBarHeight = (miles: number, peakMiles: number) =>
	heights[Math.min(20, Math.max(0, Math.round((miles / Math.max(1, peakMiles)) * 20)))];

export const chartCoordinates = (miles: number[], peak: number, width: number, height: number) =>
	miles.map((value, index) => ({
		x: ((index + 0.5) / miles.length) * width,
		y: 6 + (1 - Math.min(1, Math.max(0, value / Math.max(1, peak)))) * Math.max(0, height - 12)
	}));
