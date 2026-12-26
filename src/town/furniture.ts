import { Batch, ink, seeded, type Point } from './kit';

const rand = seeded(77);
const grains = [ink.grain, '#b56d40', '#9c5a36'];

/** A wooden slab with grain running along its longer side. */
export function slab(
	b: Batch,
	w: number,
	h: number,
	d: number,
	x: number,
	y: number,
	z: number,
	color = ink.woodTop
) {
	b.box(w, h, d, color, x, y, z);
	const long = w > d;
	const run = long ? w : d;
	const across = long ? d : w;
	const boards = Math.max(1, Math.round(across / 0.32));
	for (let i = 1; i < boards; i++) {
		const o = -across / 2 + (across * i) / boards;
		b.box(
			long ? w : 0.014,
			0.004,
			long ? 0.014 : d,
			ink.woodDark,
			x + (long ? 0 : o),
			y + h,
			z + (long ? o : 0)
		);
	}
	for (let i = 0; i < run * 4; i++) {
		const l = 0.12 + rand() * 0.42;
		const a = (rand() - 0.5) * (run - l);
		const o = (rand() - 0.5) * (across - 0.08);
		b.box(
			long ? l : 0.016,
			0.005,
			long ? 0.016 : l,
			grains[i % 3],
			x + (long ? a : o),
			y + h,
			z + (long ? o : a)
		);
	}
}

/** Heavy workbench on splayed trestle legs. `top` puts things on it, with 0 at the top's height. */
export function bench(
	b: Batch,
	x: number,
	z: number,
	ry: number,
	w: number,
	d: number,
	top?: () => void,
	h = 0.72
) {
	b.at(x, 0.18, z, ry, () => {
		slab(b, w, 0.1, d, 0, h - 0.1, 0);
		for (const s of [-1, 1]) {
			for (const t of [-1, 1])
				b.box(0.12, h - 0.08, 0.12, ink.wood, s * (w / 2 - 0.2), 0, t * (d / 2 - 0.12), [
					t * 0.12,
					0,
					0
				]);
			b.box(0.09, 0.1, d - 0.2, ink.woodDark, s * (w / 2 - 0.2), 0.2, 0);
		}
		b.box(w - 0.4, 0.09, 0.09, ink.woodDark, 0, 0.21, 0);
	});
	if (top) b.at(x, 0.18 + h, z, ry, top);
}

const handle = (b: Batch, x: number, y: number, z: number, upright = false) =>
	b.box(upright ? 0.025 : 0.13, upright ? 0.15 : 0.025, 0.03, ink.paper, x, y, z);

/** Desk with drawers at one end, against a wall. Its front faces +z. */
export function desk(b: Batch, x: number, z: number, ry: number, w: number, top?: () => void) {
	b.at(x, 0.18, z, ry, () => {
		slab(b, w, 0.09, 0.85, 0, 0.65, 0);
		b.box(0.75, 0.65, 0.76, ink.wood, w / 2 - 0.42, 0, 0);
		for (let i = 0; i < 3; i++) {
			b.box(0.62, 0.17, 0.03, ink.woodTop, w / 2 - 0.42, 0.06 + i * 0.2, 0.385);
			handle(b, w / 2 - 0.42, 0.135 + i * 0.2, 0.41);
		}
		b.box(0.1, 0.65, 0.76, ink.wood, -w / 2 + 0.08, 0, 0);
		b.box(w - 0.9, 0.5, 0.04, ink.woodDark, -0.38, 0.12, -0.34);
	});
	if (top) b.at(x, 0.18 + 0.74, z, ry, top);
}

/** Tall cupboard: open shelves with jars and books above, doors or drawers below. Its front faces +z. */
export function cupboard(b: Batch, x: number, z: number, ry: number, w = 1.15, h = 2.5) {
	b.at(x, 0.18, z, ry, () => {
		const d = 0.55;
		const low = 0.85;
		b.box(w, h, 0.05, ink.woodDeep, 0, 0, -d / 2 + 0.03);
		// Planks and a brace on the back, which shows from outside
		for (let i = 0; i < 4; i++)
			b.box(
				w / 4 - 0.02,
				h,
				0.03,
				i % 2 ? ink.wood : ink.woodTop,
				(w / 4) * (i - 1.5),
				0,
				-d / 2 - 0.01
			);
		for (const y of [0.3, h - 0.4]) b.box(w, 0.12, 0.04, ink.woodDark, 0, y, -d / 2 - 0.03);
		for (const s of [-1, 1]) b.box(0.07, h, d, ink.wood, s * (w / 2 - 0.035), 0, 0);
		b.box(w + 0.1, 0.1, d + 0.1, ink.woodTop, 0, h, 0);
		b.box(w, 0.08, d, ink.woodDark, 0, 0, 0);
		b.box(w - 0.1, low, d - 0.04, ink.wood, 0, 0, 0);
		for (const s of [-1, 1]) {
			b.box(w / 2 - 0.09, low - 0.16, 0.03, ink.woodTop, (s * w) / 4 - s * 0.01, 0.1, d / 2);
			b.box(w / 2 - 0.24, low - 0.34, 0.035, ink.wood, (s * w) / 4 - s * 0.01, 0.19, d / 2);
			handle(b, s * 0.07, 0.5, d / 2 + 0.03, true);
		}
		const rows = Math.floor((h - low) / 0.5);
		const gap = (h - low) / rows;
		for (let r = 0; r < rows; r++) {
			b.box(w - 0.1, 0.045, d - 0.04, ink.woodTop, 0, low + r * gap, 0);
			clutter(b, -w / 2 + 0.16, w / 2 - 0.14, low + r * gap + 0.045, 0.05, gap - 0.1);
		}
		b.box(0.05, h - low, 0.04, ink.woodTop, 0, low, d / 2 - 0.02);
	});
}

/** Jars, tins, books, rolls of tape and boxes along a shelf. */
export function clutter(b: Batch, from: number, to: number, y: number, z: number, room = 0.4) {
	let x = from;
	while (x < to) {
		const k = rand();
		const c = [
			ink.steel,
			ink.navy,
			ink.steelLight,
			ink.orange,
			ink.red,
			ink.leafLight,
			ink.woodLight
		][Math.floor(rand() * 7)];
		if (k < 0.3) {
			const h = Math.min(room, 0.16 + rand() * 0.14);
			b.cyl(0.07, 0.07, h, c, x, y, z, 8);
			b.cyl(0.04, 0.045, 0.05, ink.dark, x, y + h, z, 7);
			x += 0.19;
		} else if (k < 0.6) {
			for (let i = 0; i < 3 && x < to; i++, x += 0.065)
				b.box(
					0.055,
					Math.min(room, 0.24 + rand() * 0.1),
					0.2,
					[ink.navy, ink.red, ink.steelLight, ink.gold][Math.floor(rand() * 4)],
					x,
					y,
					z
				);
			x += 0.05;
		} else if (k < 0.75) {
			b.ring(0.07, 0.035, c, x + 0.02, y + 0.04, z, [Math.PI / 2, 0, 0]);
			x += 0.24;
		} else if (k < 0.9) {
			b.box(0.2, 0.14, 0.2, ink.woodLight, x + 0.04, y, z);
			b.box(0.21, 0.03, 0.21, ink.woodTop, x + 0.04, y + 0.13, z);
			x += 0.28;
		} else x += 0.12;
	}
}

/** Little curls of planed wood. */
export function shavings(b: Batch, x: number, y: number, z: number, spread: number, n: number) {
	for (let i = 0; i < n; i++) {
		const a = rand() * 6.3;
		const r = spread * Math.sqrt(rand());
		b.ring(
			0.045,
			0.014,
			i % 3 ? ink.woodLight : '#f3cb93',
			x + Math.sin(a) * r,
			y + 0.025,
			z + Math.cos(a) * r,
			[1.2 + rand(), rand() * 6, rand() * 6],
			3.6
		);
	}
}

export const tools = {
	plane(b: Batch, x: number, z: number, ry: number) {
		b.at(x, 0, z, ry, () => {
			b.box(0.36, 0.07, 0.13, ink.steel, 0, 0, 0);
			b.box(0.08, 0.13, 0.05, ink.dark, -0.1, 0.07, 0, [0, 0, 0.3]);
			b.ball(0.045, ink.woodDark, 0.11, 0.11, 0, 1);
			b.box(0.02, 0.15, 0.09, ink.steelLight, 0.02, 0.05, 0, [0, 0, -0.6]);
		});
	},
	chisel(b: Batch, x: number, z: number, ry: number) {
		b.at(x, 0, z, ry, () => {
			b.box(0.2, 0.03, 0.05, ink.steelLight, 0.12, 0.01, 0);
			b.cyl(0.03, 0.035, 0.16, ink.orange, -0.06, -0.05, 0, 7, [0, 0, Math.PI / 2]);
		});
	},
	saw(b: Batch, x: number, z: number, ry: number) {
		b.at(x, 0, z, ry, () => {
			b.box(0.5, 0.02, 0.12, ink.steelLight, 0.18, 0.01, 0);
			b.box(0.15, 0.04, 0.17, ink.woodDark, -0.14, 0.005, 0.01);
		});
	},
	drill(b: Batch, x: number, z: number, ry: number) {
		b.at(x, 0, z, ry, () => {
			b.cyl(0.07, 0.07, 0.24, ink.steel, 0, -0.04, 0, 8, [0, 0, Math.PI / 2]);
			b.box(0.08, 0.05, 0.22, ink.orange, -0.05, 0.02, 0.12);
			b.box(0.14, 0.07, 0.1, ink.dark, -0.05, 0.01, 0.25);
			b.cyl(0.015, 0.03, 0.14, ink.steelLight, 0.18, 0.01, 0, 6, [0, 0, -Math.PI / 2]);
		});
	},
	vise(b: Batch, x: number, z: number) {
		b.box(0.2, 0.05, 0.16, ink.dark, x, 0, z);
		for (const s of [-1, 1]) b.box(0.05, 0.17, 0.17, ink.steel, x + s * 0.07, 0.05, z);
		b.cyl(0.016, 0.016, 0.24, ink.steelLight, x + 0.14, 0, z, 6, [0, 0, Math.PI / 2]);
		b.box(0.02, 0.16, 0.02, ink.steelLight, x + 0.25, 0.04, z);
	},
	board(b: Batch, x: number, z: number, w = 0.7, d = 0.36, ry = 0) {
		b.at(x, 0, z, ry, () => {
			b.box(w, 0.045, d, ink.woodLight, 0, 0, 0);
			for (let i = 0; i < 3; i++)
				b.box(w * 0.7, 0.004, 0.012, ink.woodTop, 0, 0.045, -d / 3 + (i * d) / 3);
		});
	},
	bucket(b: Batch, x: number, z: number, y = 0, full = true) {
		b.cyl(0.17, 0.13, 0.26, ink.woodTop, x, y, z, 10);
		b.cyl(0.175, 0.17, 0.035, ink.woodDark, x, y + 0.19, z, 10);
		b.cyl(0.15, 0.145, 0.03, ink.woodDark, x, y + 0.05, z, 10);
		if (full) shavings(b, x, y + 0.26, z, 0.11, 8);
	},
	lamp(b: Batch, glow: Batch, x: number, y: number, z: number, color = ink.leaf) {
		b.cyl(0.09, 0.1, 0.03, ink.dark, x, y, z, 10);
		b.cyl(0.015, 0.015, 0.3, ink.gold, x, y + 0.03, z, 6);
		b.cyl(0.05, 0.15, 0.13, color, x, y + 0.29, z, 10);
		glow.cyl(0.12, 0.13, 0.02, '#ffe2a0', x, y + 0.275, z, 10);
	}
};

/** Picture frame on a wall. `art` draws at the frame's middle, facing +z. */
export function frame(
	b: Batch,
	x: number,
	y: number,
	z: number,
	ry: number,
	w: number,
	h: number,
	ground: string,
	art?: () => void
) {
	b.at(x, y, z, ry, () => {
		b.box(w, h, 0.05, ink.woodTop, 0, -h / 2, 0.02);
		b.box(w - 0.13, h - 0.13, 0.03, ground, 0, -h / 2 + 0.065, 0.04);
		art?.();
	});
}

/** A monkey's portrait, to go in a frame. */
export function portrait(b: Batch, fur: string, coat: string) {
	b.box(0.36, 0.2, 0.02, coat, 0, -0.3, 0.06);
	b.cyl(0.15, 0.15, 0.02, fur, 0, 0.01, 0.065, 14, [Math.PI / 2, 0, 0]);
	for (const s of [-1, 1]) {
		b.cyl(0.055, 0.055, 0.02, fur, s * 0.16, 0.02, 0.06, 10, [Math.PI / 2, 0, 0]);
		b.box(0.025, 0.035, 0.01, ink.dark, s * 0.05, 0.02, 0.09);
	}
	b.cyl(0.085, 0.085, 0.02, '#e0b184', 0, -0.05, 0.075, 12, [Math.PI / 2, 0, 0]);
}

export function lantern(b: Batch, glow: Batch, x: number, y: number, z: number, drop: number) {
	b.box(0.02, drop, 0.02, ink.dark, x, y - drop, z);
	b.cyl(0.05, 0.2, 0.1, ink.bamboo, x, y - drop - 0.08, z, 10);
	glow.cyl(0.14, 0.11, 0.22, '#ffd27a', x, y - drop - 0.29, z, 10);
	b.cyl(0.13, 0.13, 0.03, ink.bamboo, x, y - drop - 0.32, z, 10);
	for (let i = 0; i < 4; i++)
		b.box(
			0.015,
			0.22,
			0.015,
			ink.bamboo,
			x + Math.sin(i * 1.57) * 0.14,
			y - drop - 0.29,
			z + Math.cos(i * 1.57) * 0.14
		);
}

export function barrel(b: Batch, x: number, z: number, y = 0.18) {
	b.cyl(0.3, 0.25, 0.36, ink.woodTop, x, y, z, 12);
	b.cyl(0.25, 0.3, 0.36, ink.woodTop, x, y + 0.36, z, 12);
	for (const [h, r] of [
		[0.08, 0.285],
		[0.32, 0.31],
		[0.58, 0.285]
	])
		b.cyl(r, r, 0.05, ink.steel, x, y + h, z, 12);
}

export function crate(b: Batch, x: number, z: number, s = 0.6, y = 0.18, ry = 0) {
	b.at(x, y, z, ry, () => {
		b.box(s * 0.94, s * 0.94, s * 0.94, ink.woodDark, 0, 0, 0);
		for (const e of [-1, 1])
			for (let i = 0; i < 3; i++) {
				b.box(s, s * 0.26, 0.04, ink.woodTop, 0, 0.02 + i * s * 0.33, (e * s) / 2);
				b.box(0.04, s * 0.26, s, ink.wood, (e * s) / 2, 0.02 + i * s * 0.33, 0);
			}
	});
}

/** Two posts and a little plank roof, to hang things on outdoors. Hang them from z = 0.06 up. */
export function stand(
	b: Batch,
	x: number,
	z: number,
	ry: number,
	w: number,
	h: number,
	hung: () => void
) {
	b.at(x, 0.18, z, ry, () => {
		for (const s of [-1, 1]) {
			b.box(0.11, h, 0.11, ink.wood, (s * w) / 2, 0, 0);
			b.box(0.16, 0.12, 0.6, ink.woodDark, (s * w) / 2, 0, 0);
			b.rod([(s * w) / 2, 0.5, 0], [(s * w) / 2, 0.06, 0.26], 0.035, ink.woodDark);
		}
		b.box(w, 0.08, 0.08, ink.wood, 0, h - 0.16, 0);
		for (const s of [-1, 1])
			b.box(w + 0.5, 0.05, 0.42, s > 0 ? ink.woodTop : ink.woodDark, 0, h + 0.02, s * 0.17, [
				s * 0.5,
				0,
				0
			]);
		b.box(w + 0.54, 0.06, 0.1, ink.woodDark, 0, h + 0.14, 0);
		hung();
	});
}

/** A bamboo pole with a lantern hanging from its arm, which points along `ry`. */
export function lampPost(b: Batch, glow: Batch, x: number, z: number, ry: number, h = 2.9) {
	const [dx, dz] = [Math.sin(ry), Math.cos(ry)];
	b.cyl(0.05, 0.075, h, ink.bamboo, x, 0, z, 7);
	for (const y of [0.8, 1.7]) b.cyl(0.075, 0.075, 0.05, ink.grain, x, y, z, 7);
	b.rod(
		[x - dx * 0.15, h - 0.12, z - dz * 0.15],
		[x + dx * 0.7, h, z + dz * 0.7],
		0.035,
		ink.bamboo
	);
	b.rod([x, h - 0.55, z], [x + dx * 0.42, h - 0.06, z + dz * 0.42], 0.025, ink.grain);
	lantern(b, glow, x + dx * 0.6, h, z + dz * 0.6, 0.22);
}

/** A slack rope between two poles, with small lights and flags on it. */
export function garland(b: Batch, glow: Batch, from: Point, to: Point, sag: number, n: number) {
	const at = (t: number): Point => [
		from[0] + (to[0] - from[0]) * t,
		from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t),
		from[2] + (to[2] - from[2]) * t
	];
	const turn = Math.atan2(-(to[2] - from[2]), to[0] - from[0]);
	const flags = [ink.red, ink.gold, '#3b8f96', ink.orange, ink.leafLight];
	for (let i = 0; i < n; i++) {
		b.rod(at(i / n), at((i + 1) / n), 0.014, ink.sandLight, 4);
		const [x, y, z] = at((i + 0.5) / n);
		if (i % 2) {
			b.box(0.012, 0.08, 0.012, ink.dark, x, y - 0.08, z);
			glow.ball(0.075, '#ffd98a', x, y - 0.14, z, 1);
		} else b.cyl(0.13, 0.005, 0.26, flags[(i / 2) % 5], x, y - 0.27, z, 3, [0, turn, 0]);
	}
}

/** A painted board with a big bunch of bananas on it, for the backs of the stands. */
export function poster(b: Batch, w: number, h: number, y: number, ground: string) {
	b.box(w, h, 0.05, ink.woodTop, 0, y, 0.05);
	b.box(w - 0.12, h - 0.12, 0.04, ground, 0, y + 0.06, 0.065);
	b.cyl(h * 0.36, h * 0.36, 0.02, ink.paper, 0, y + h / 2 - 0.01, 0.09, 18, [Math.PI / 2, 0, 0]);
	for (let i = 0; i < 4; i++)
		b.ring(
			h * 0.2,
			h * 0.05,
			i % 2 ? ink.gold : '#e0a336',
			i * h * 0.05 - h * 0.09,
			y + h / 2 + h * 0.02,
			0.11,
			[0, 0, 2.2 + i * 0.28],
			2.1
		);
	for (const s of [-1, 1])
		for (const v of [0.25, 0.5, 0.75])
			b.box(w * 0.13, 0.05, 0.02, ink.paper, s * w * 0.36, y + h * v, 0.09);
}
