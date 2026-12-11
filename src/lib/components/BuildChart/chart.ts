// Container units size graphics against the plot independently of the 3rem button.
const heights = [
	'h-[3cqh]',
	'h-[5cqh]',
	'h-[10cqh]',
	'h-[15cqh]',
	'h-[20cqh]',
	'h-[25cqh]',
	'h-[30cqh]',
	'h-[35cqh]',
	'h-[40cqh]',
	'h-[45cqh]',
	'h-[50cqh]',
	'h-[55cqh]',
	'h-[60cqh]',
	'h-[65cqh]',
	'h-[70cqh]',
	'h-[75cqh]',
	'h-[80cqh]',
	'h-[85cqh]',
	'h-[90cqh]',
	'h-[95cqh]',
	'h-[100cqh]'
] as const;

export const chartBarHeight = (miles: number, peakMiles: number) =>
	heights[Math.min(20, Math.max(0, Math.round((miles / Math.max(1, peakMiles)) * 20)))];

export const chartCoordinates = (miles: number[], peak: number, width: number, height: number) =>
	miles.map((value, index) => ({
		x: ((index + 0.5) / miles.length) * width,
		y: 6 + (1 - Math.min(1, Math.max(0, value / Math.max(1, peak)))) * Math.max(0, height - 12)
	}));
