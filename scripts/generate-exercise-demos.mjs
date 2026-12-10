import fs from 'node:fs/promises';
import { chromium } from '@playwright/test';
import gifenc from 'gifenc';
import { format } from 'prettier';
const { GIFEncoder } = gifenc;

// Original schematic poses. No third-party exercise images or animations are used.
const names = [
	'Goblet squat',
	'Kettlebell step-up',
	'Kettlebell deadlift',
	'Weighted calf raise',
	'Suitcase carry',
	'Kettlebell split squat',
	'Controlled step-down',
	'Supported single-leg RDL',
	'Seated bent-knee calf raise',
	'Kettlebell front-rack march',
	'Light kettlebell floor press',
	'Supported kettlebell row',
	'Dead bug',
	'Supported calf raise',
	'Wall-supported toe raise',
	'Light suitcase hold',
	'Light front-rack hold',
	'Short side plank',
	'Easy glute bridge',
	'Light farmer carry',
	'Side-lying hip raise',
	'Bird dog'
];
const palette = [
	[248, 248, 245],
	[39, 41, 33],
	[102, 105, 94],
	[222, 223, 215],
	[232, 197, 50],
	[175, 179, 165],
	[255, 255, 255],
	[139, 144, 127]
];
const output = new URL('../static/exercises/', import.meta.url);
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
try {
	const page = await browser.newPage();
	for (const name of names) {
		const result = await page.evaluate(
			({ name, palette }) => {
				const canvas = document.createElement('canvas');
				canvas.width = 320;
				canvas.height = 240;
				const ctx = canvas.getContext('2d');
				const frames = [];
				let poster = '';
				const mix = (a, b, u) => a.map((value, index) => value + (b[index] - value) * u);
				for (let frame = 0; frame < 24; frame++) {
					const phase = frame / 24;
					const u = (1 - Math.cos(phase * Math.PI * 2)) / 2;
					const slow =
						phase < 0.75
							? (1 - Math.cos((phase / 0.75) * Math.PI)) / 2
							: (1 + Math.cos(((phase - 0.75) / 0.25) * Math.PI)) / 2;
					let p = {
						s: [150, 75],
						h: [150, 135],
						k: [160, 173],
						a: [160, 210],
						K: [138, 173],
						A: [138, 210],
						e: [130, 102],
						w: [132, 138],
						E: [172, 102],
						W: [172, 138],
						head: [150, 52]
					};
					let end;
					let bells = [];
					let block = null;
					let support = null;
					let foot = null;
					if (name === 'Goblet squat') {
						p = { ...p, e: [128, 97], w: [148, 94], E: [174, 98], W: [153, 94] };
						end = {
							s: [145, 110],
							h: [135, 168],
							k: [184, 173],
							a: [175, 210],
							K: [135, 183],
							A: [124, 210],
							e: [122, 132],
							w: [146, 129],
							E: [177, 134],
							W: [153, 129],
							head: [145, 87]
						};
						bells = ['W'];
					} else if (name === 'Kettlebell split squat') {
						p = {
							...p,
							h: [145, 132],
							s: [148, 72],
							head: [148, 49],
							k: [182, 170],
							a: [185, 210],
							K: [112, 167],
							A: [90, 205],
							e: [130, 100],
							w: [147, 96],
							E: [170, 101],
							W: [153, 96]
						};
						end = {
							s: [148, 107],
							h: [145, 167],
							k: [181, 173],
							K: [128, 200],
							e: [129, 134],
							w: [147, 132],
							E: [172, 136],
							W: [153, 132],
							head: [148, 84]
						};
						bells = ['W'];
					} else if (name === 'Kettlebell deadlift' || name === 'Supported single-leg RDL') {
						end = {
							s: [183, 123],
							h: [132, 139],
							k: [158, 174],
							K: [139, 175],
							e: [178, 148],
							w: [167, 178],
							E: [185, 150],
							W: [170, 179],
							head: [205, 119]
						};
						bells = ['W'];
						if (name.includes('single-leg')) {
							p.w = [103, 113];
							p.e = [125, 94];
							end.w = [103, 113];
							end.e = [147, 115];
							end.K = [95, 143];
							end.A = [59, 148];
							support = [95, 115, 17, 95];
						}
					} else if (name === 'Kettlebell step-up') {
						block = [165, 185, 80, 25];
						p = {
							...p,
							s: [137, 85],
							h: [137, 145],
							head: [137, 62],
							k: [168, 155],
							a: [185, 185],
							K: [123, 179],
							A: [122, 210],
							e: [158, 111],
							w: [169, 146],
							E: [157, 113],
							W: [168, 150]
						};
						end = {
							s: [184, 52],
							h: [184, 112],
							head: [184, 29],
							k: [181, 149],
							K: [149, 151],
							A: [145, 184],
							e: [201, 80],
							w: [205, 114],
							E: [202, 80],
							W: [205, 117]
						};
						bells = ['W'];
					} else if (name === 'Controlled step-down') {
						block = [165, 185, 80, 25];
						p = {
							...p,
							s: [175, 55],
							h: [175, 115],
							head: [175, 32],
							k: [180, 150],
							a: [185, 185],
							K: [146, 151],
							A: [141, 185],
							e: [151, 87],
							w: [135, 109],
							E: [198, 87],
							W: [215, 108]
						};
						end = {
							s: [175, 84],
							h: [175, 144],
							k: [199, 164],
							K: [145, 177],
							A: [140, 210],
							head: [175, 61],
							e: [150, 111],
							w: [132, 125],
							E: [202, 112],
							W: [216, 130]
						};
					} else if (name === 'Weighted calf raise' || name === 'Supported calf raise') {
						support = [104, 112, 10, 98];
						p.w = [109, 114];
						p.e = [127, 98];
						end = Object.fromEntries(
							Object.entries(p)
								.filter(([key]) => !['w', 'e'].includes(key))
								.map(([key, [x, y]]) => [key, [x, y - 12]])
						);
						foot = { heel: 'a', toe: [180, 210] };
						if (name === 'Weighted calf raise') bells = ['W'];
					} else if (name === 'Wall-supported toe raise') {
						support = [98, 45, 5, 165];
						p = {
							...p,
							s: [119, 75],
							h: [139, 135],
							head: [117, 52],
							k: [161, 175],
							a: [174, 210],
							K: [148, 174],
							A: [161, 210]
						};
						end = { a: [174, 210] };
						foot = { heel: 'a', toe: mix([198, 210], [198, 195], u) };
					} else if (name === 'Seated bent-knee calf raise') {
						block = [95, 148, 65, 8];
						p = {
							...p,
							s: [125, 88],
							h: [125, 148],
							head: [125, 65],
							k: [183, 153],
							a: [185, 210],
							K: [170, 154],
							A: [172, 210],
							e: [150, 121],
							w: [177, 144],
							E: [150, 124],
							W: [181, 143]
						};
						end = { a: [185, 198], A: [172, 200], k: [183, 149], W: [181, 139] };
						foot = { heel: 'a', toe: [211, 210] };
						bells = ['W'];
					} else if (name === 'Kettlebell front-rack march' || name === 'Light front-rack hold') {
						p = { ...p, E: [178, 104], W: [162, 88] };
						bells = ['W'];
						if (name.includes('march')) end = { k: [185, 135], a: [182, 166], h: [150, 133] };
						else end = { s: [150, 73], h: [150, 133], W: [162, 86], head: [150, 50] };
					} else if (name === 'Supported kettlebell row') {
						support = [98, 134, 18, 76];
						p = {
							...p,
							s: [163, 111],
							h: [125, 139],
							head: [184, 104],
							k: [148, 176],
							a: [153, 210],
							K: [115, 176],
							A: [111, 210],
							e: [129, 120],
							w: [106, 133],
							E: [181, 140],
							W: [183, 173]
						};
						end = { E: [194, 105], W: [161, 133] };
						bells = ['W'];
					} else if (name === 'Light kettlebell floor press') {
						p = {
							...p,
							s: [111, 193],
							h: [170, 194],
							head: [81, 188],
							k: [205, 166],
							a: [232, 210],
							K: [190, 171],
							A: [216, 210],
							e: [130, 204],
							w: [149, 195],
							E: [141, 190],
							W: [141, 158]
						};
						end = { E: [115, 151], W: [114, 111] };
						bells = ['W'];
					} else if (name === 'Dead bug') {
						p = {
							...p,
							s: [112, 193],
							h: [170, 193],
							head: [82, 187],
							k: [181, 148],
							a: [217, 148],
							K: [167, 148],
							A: [200, 148],
							e: [113, 157],
							w: [113, 123],
							E: [100, 162],
							W: [100, 125]
						};
						end = { k: [216, 184], a: [255, 201], E: [76, 183], W: [48, 182] };
					} else if (name === 'Easy glute bridge') {
						p = {
							...p,
							s: [108, 201],
							h: [165, 201],
							head: [78, 197],
							k: [212, 165],
							a: [236, 210],
							K: [202, 168],
							A: [222, 210],
							e: [132, 211],
							w: [153, 212],
							E: [125, 206],
							W: [145, 209]
						};
						end = { h: [165, 180] };
					} else if (name === 'Short side plank') {
						p = {
							...p,
							s: [109, 174],
							h: [165, 191],
							head: [83, 161],
							k: [210, 199],
							a: [252, 210],
							K: [206, 202],
							A: [245, 210],
							e: [110, 210],
							w: [141, 210],
							E: [134, 180],
							W: [158, 185]
						};
						end = { s: [111, 152], h: [168, 165], head: [85, 140], E: [138, 159], W: [161, 160] };
					} else if (name === 'Side-lying hip raise') {
						p = {
							...p,
							s: [104, 191],
							h: [151, 195],
							head: [77, 179],
							k: [207, 195],
							a: [259, 195],
							K: [207, 201],
							A: [259, 204],
							e: [106, 210],
							w: [135, 210],
							E: [125, 199],
							W: [145, 206]
						};
						end = { k: [207, 166], a: [257, 139] };
					} else if (name === 'Bird dog') {
						p = {
							...p,
							s: [125, 137],
							h: [186, 141],
							head: [102, 127],
							k: [185, 200],
							a: [219, 210],
							K: [181, 197],
							A: [217, 206],
							e: [122, 174],
							w: [121, 210],
							E: [133, 171],
							W: [140, 210]
						};
						end = { K: [221, 141], A: [263, 138], E: [90, 131], W: [55, 130] };
					} else {
						bells = name === 'Light farmer carry' ? ['w', 'W'] : ['W'];
						if (name.includes('carry')) {
							const stride = Math.sin(phase * Math.PI * 2);
							end = {
								k: [160 + stride * 12, 171],
								a: [160 + stride * 18, 210 - Math.max(0, stride) * 8],
								K: [138 - stride * 12, 171],
								A: [138 - stride * 18, 210 - Math.max(0, -stride) * 8]
							};
						} else end = { s: [150, 73], h: [150, 133], W: [172, 136], head: [150, 50] };
					}
					const pace =
						name === 'Controlled step-down' || name === 'Kettlebell split squat' ? slow : u;
					for (const [key, point] of Object.entries(end))
						p[key] = mix(p[key], point, name.includes('carry') ? 1 : pace);
					ctx.fillStyle = 'rgb(248,248,245)';
					ctx.fillRect(0, 0, 320, 240);
					const line = (a, b, color = 1, width = 7) => {
						ctx.strokeStyle = `rgb(${palette[color]})`;
						ctx.lineWidth = width;
						ctx.lineCap = 'round';
						ctx.beginPath();
						ctx.moveTo(...a);
						ctx.lineTo(...b);
						ctx.stroke();
					};
					line([35, 214], [285, 214], 3, 2);
					for (const box of [block, support])
						if (box) {
							ctx.fillStyle = `rgb(${palette[3]})`;
							ctx.fillRect(...box);
							ctx.strokeStyle = `rgb(${palette[2]})`;
							ctx.lineWidth = 2;
							ctx.strokeRect(...box);
						}
					line(p.h, p.K, 5, 7);
					line(p.K, p.A, 5, 7);
					line(p.s, p.E, 5, 6);
					line(p.E, p.W, 5, 6);
					line(p.s, p.h, 1, 12);
					line(p.h, p.k, 1, 8);
					line(p.k, p.a, 1, 8);
					line(p.s, p.e, 1, 6);
					line(p.e, p.w, 1, 6);
					line(p.s, p.head, 1, 6);
					ctx.fillStyle = `rgb(${palette[1]})`;
					ctx.beginPath();
					ctx.arc(...p.head, 10, 0, Math.PI * 2);
					ctx.fill();
					line(p.a, foot?.toe ?? [p.a[0] + 15, p.a[1]], 1, 5);
					line(p.A, [p.A[0] + 12, p.A[1]], 5, 4);
					for (const key of ['s', 'h', 'k', 'e']) {
						ctx.fillStyle = `rgb(${palette[2]})`;
						ctx.beginPath();
						ctx.arc(...p[key], 3, 0, Math.PI * 2);
						ctx.fill();
					}
					for (const key of bells) {
						const [x, y] = p[key];
						ctx.strokeStyle = `rgb(${palette[1]})`;
						ctx.lineWidth = 3;
						ctx.beginPath();
						ctx.arc(x, y + 4, 6, Math.PI, 0);
						ctx.stroke();
						ctx.fillStyle = `rgb(${palette[4]})`;
						ctx.beginPath();
						ctx.arc(x, y + 13, 10, 0, Math.PI * 2);
						ctx.fill();
					}
					if (frame === 0) poster = canvas.toDataURL('image/png').split(',')[1];
					const rgba = ctx.getImageData(0, 0, 320, 240).data;
					const indexed = new Uint8Array(320 * 240);
					for (let pixel = 0; pixel < indexed.length; pixel++) {
						let best = 0;
						let distance = Infinity;
						for (let color = 0; color < palette.length; color++) {
							const delta =
								(rgba[pixel * 4] - palette[color][0]) ** 2 +
								(rgba[pixel * 4 + 1] - palette[color][1]) ** 2 +
								(rgba[pixel * 4 + 2] - palette[color][2]) ** 2;
							if (delta < distance) {
								distance = delta;
								best = color;
							}
						}
						indexed[pixel] = best;
					}
					let binary = '';
					for (let start = 0; start < indexed.length; start += 16384)
						binary += String.fromCharCode(...indexed.subarray(start, start + 16384));
					frames.push(btoa(binary));
				}
				return { frames, poster };
			},
			{ name, palette }
		);
		const gif = GIFEncoder();
		for (const frame of result.frames)
			gif.writeFrame(new Uint8Array(Buffer.from(frame, 'base64')), 320, 240, {
				palette,
				delay: 160,
				repeat: 0
			});
		gif.finish();
		const slug = name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '');
		await fs.writeFile(new URL(`${slug}.gif`, output), gif.bytes());
		await fs.writeFile(new URL(`${slug}.png`, output), Buffer.from(result.poster, 'base64'));
		process.stdout.write(`Created ${slug}\n`);
	}
} finally {
	await browser.close();
}
const manifest = Object.fromEntries(
	names.map((name) => {
		const slug = name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '');
		return [name, { gif: `exercises/${slug}.gif`, poster: `exercises/${slug}.png` }];
	})
);
await fs.writeFile(
	new URL('../src/lib/components/ExerciseDemo/exercise-media.ts', import.meta.url),
	await format(
		`import type { AssetPath } from '$app/types';\n\n// Generated by scripts/generate-exercise-demos.mjs.\nexport const exerciseMedia: Record<string, { gif: AssetPath; poster: AssetPath }> = ${JSON.stringify(manifest, null, 2)};\n`,
		{
			parser: 'typescript',
			useTabs: true,
			singleQuote: true,
			trailingComma: 'none',
			printWidth: 100
		}
	)
);
