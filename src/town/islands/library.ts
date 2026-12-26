import { CatmullRomCurve3, Vector3 } from 'three';
import type { Size, Troop } from '../crowd';
import { smooth, spell } from '../ease';
import {
	bench,
	crate,
	frame,
	garland,
	lampPost,
	portrait,
	poster,
	slab,
	stand,
	tools
} from '../furniture';
import { ink, seeded, type Batch } from '../kit';
import { Item } from '../items';
import { jungle, lawn, ribbon, rock, room, sand } from '../land';
import { Life } from '../life';
import { loop, places } from '../map';
import { Monkey } from '../monkey';
import { banana, fern, greatTree, mushrooms, potted, vine } from '../plants';
import { FLOOR, HALF_D, HALF_W, platform, type Room } from '../platform';
import { rootedAt } from '../roots';
import { bookTool, Spot, Tool, type Trail } from '../spots';
import { wateringCan } from '../props';
import { Track } from '../walkers';
import { pour, spray, type Fall } from '../water';
import type { Island } from '.';

const at = places.library;

/** The big tree, and the end of the bough that a monkey hangs from to read. */
const readingTree = { x: -4.6, z: -6.5 };
const perch = new Vector3(-6.6, 3.85, -4.6);

/** The dock behind the room: where it leaves the grass, and where it ends. */
const dock = { x: -1.2, from: -6.4, to: -11, wide: 2 };
/** Where the pelican lands. */
export const landing = new Vector3(dock.x + 0.4, 0.2, dock.to + 0.25).add(at);

/** The sandy path around the room. */
const round = loop([
	[3.3, 0.1],
	[5, -0.5],
	[5.65, 0.6],
	[5.7, 3.4],
	[4.4, 5],
	[1, 5.1],
	[-2.2, 5.1],
	[-3, 4],
	[-2.6, 1.9],
	[-1.4, 1.3],
	[0.6, 1.4],
	[1.9, 0.95]
]);

/** The stream on the library's island. It springs from the rocks behind the room, and falls off the cliff into the clouds. */
const river = new CatmullRomCurve3(
	[
		[3.95, -6.1],
		[4.9, -5.98],
		[5.75, -5.25],
		[6.25, -4.4],
		[6.75, -3],
		[6.9, -1.4],
		[7, 0.1],
		[6.95, 1.5],
		[6.85, 2.9],
		[6.45, 4.2],
		[5.85, 5.15],
		[5.6, 6]
	].map(([x, z]) => new Vector3(x, 0, z))
);
const riverEnd = river.points[river.points.length - 1];
/** The pool where it begins, and the water that comes down into it out of the rocks. */
const pool = { x: 3.85, z: -6.15, r: 0.6 };
const spring: Fall = {
	from: new Vector3(3.15, 1.12, -6.3),
	turn: Math.PI / 2 - 0.2,
	drop: 1.08,
	out: 0.4,
	wide: [0.2, 0.32],
	thick: 0.12,
	lead: 0.3
};
const waterfall: Fall = {
	from: new Vector3(riverEnd.x, 0.05, riverEnd.z + 0.42),
	turn: 0,
	drop: 9,
	out: 0.4,
	wide: [0.5, 0.95],
	thick: 0.26,
	lead: 0.9
};

const boulder = (b: Batch, x: number, y: number, z: number, r: number) =>
	b.ball(r, '#2f8aa8', x, y, z, 0, '#0d4d76');

/** The rocks that the stream springs from, with moss on top, and its pool. */
function source(b: Batch, rand: () => number) {
	for (const [x, y, z, r] of [
		[2.55, 0.2, -6.3, 0.8],
		[2.3, 0.15, -6.7, 0.5],
		[2.95, 0.15, -6.72, 0.5],
		[2.95, 0.15, -5.85, 0.4],
		[2.6, 0.78, -6.55, 0.5],
		[2.55, 0.8, -6, 0.42],
		[2.72, 1.06, -6.3, 0.42],
		// Around the opening
		[2.92, 1.3, -6.3, 0.2],
		[2.96, 1, -6.6, 0.24],
		[2.98, 1, -5.98, 0.23],
		// Around the pool
		[3.55, 0.05, -6.72, 0.27],
		[4.05, 0.03, -6.76, 0.2],
		[3.45, 0.04, -5.6, 0.2]
	])
		boulder(b, x, y, z, r);
	// The dark opening
	b.ball(0.27, ink.rockDeep, 2.92, 1.08, -6.29, 2);
	for (const [x, y, z, r] of [
		[2.62, 1.22, -6.36, 0.28],
		[2.35, 1, -6.62, 0.26],
		[2.2, 0.7, -6.2, 0.34]
	])
		b.ball(r, ink.leafLight, x, y, z, 1, ink.leaf);
	b.at(2.15, 0.85, -6.25, 0, () => fern(b, 0, 0, 0.6, rand));
	vine(b, 3.12, 1, -6.68, 0.7);
	vine(b, 3.05, 1, -5.86, 0.6);
	const { x, z, r } = pool;
	b.cyl(r + 0.15, r + 0.15, 0.004, ink.earth, x, 0.023, z, 18);
	b.cyl(r + 0.06, r + 0.06, 0.004, ink.foam, x, 0.0295, z, 18);
	b.cyl(r, r, 0.004, ink.river, x, 0.036, z, 18);
}

/** A wooden dock that reaches out over the cliff, held up by beams, with crates of books on it. */
function pier(b: Batch, glow: Batch, rand: () => number) {
	const { x, from, to, wide } = dock;
	const top = 0.2;
	const n = Math.round((from - to) / 0.3);
	for (let i = 0; i < n; i++)
		b.box(
			wide + rand() * 0.16,
			0.08,
			0.26,
			[ink.woodLight, ink.woodTop, '#d79a5e', ink.wood][Math.floor(rand() * 4)],
			x + (rand() - 0.5) * 0.06,
			top - 0.08,
			from - (i + 0.5) * 0.3,
			[0, (rand() - 0.5) * 0.05, 0]
		);
	b.box(wide - 0.3, 0.1, 0.5, ink.stone, x, 0, from + 0.3);
	for (const s of [-1, 1]) {
		const side = x + s * (wide / 2 - 0.15);
		b.box(0.14, 0.14, from - to, ink.woodDark, side, top - 0.22, (from + to) / 2);
		for (const z of [to + 0.25, to + 1.9]) {
			b.rod([side, top - 0.12, z], [side, -2.8, -7.2], 0.08, ink.wood, 6);
			b.cyl(0.09, 0.1, 0.95, ink.bark, side, top - 0.3, z, 8);
			b.cyl(0.115, 0.115, 0.1, ink.sandLight, side, top + 0.42, z, 8);
		}
		b.rod([side, top + 0.5, to + 0.25], [side, top + 0.38, to + 1.08], 0.03, ink.sandLight);
		b.rod([side, top + 0.38, to + 1.08], [side, top + 0.5, to + 1.9], 0.03, ink.sandLight);
		// Lanterns at the end show the pelican the way.
		b.cyl(0.03, 0.17, 0.12, ink.bamboo, side, top + 1.0, to + 0.25, 8);
		glow.cyl(0.11, 0.09, 0.26, '#ffd27a', side, top + 0.74, to + 0.25, 8);
	}
	const covers = [ink.red, '#27597c', ink.gold, '#3f8a5c', ink.orange, '#7d4a6b'];
	const pile = (px: number, y: number, pz: number, count: number) => {
		for (let i = 0; i < count; i++) {
			const turn = rand() * 0.8 - 0.4;
			b.box(0.36, 0.075, 0.27, covers[Math.floor(rand() * 6)], px, y + i * 0.08, pz, [0, turn, 0]);
			b.box(0.34, 0.05, 0.275, ink.paper, px + 0.012, y + 0.012 + i * 0.08, pz, [0, turn, 0]);
		}
	};
	const crateOfBooks = (px: number, pz: number) => {
		b.box(0.62, 0.42, 0.5, ink.woodTop, px, top, pz);
		b.box(0.66, 0.06, 0.54, ink.woodDark, px, top, pz);
		b.box(0.66, 0.06, 0.54, ink.woodDark, px, top + 0.36, pz);
		for (let i = 0; i < 5; i++)
			b.box(0.09, 0.2, 0.36, covers[(i * 5 + 1) % 6], px - 0.22 + i * 0.11, top + 0.36, pz);
	};
	crateOfBooks(x + 0.6, from - 0.9);
	pile(x + 0.62, top, from - 1.65, 5);
	pile(x - 0.66, top, from - 0.75, 7);
}

/** Everything on this island except the platform. */
function landscape(b: Batch, glow: Batch, fall: Batch) {
	const rand = seeded(8);
	const grass = lawn(b, 15, rock(b, 21, { gap: riverEnd }));
	sand(b, at, [round], rand);
	rootedAt(b, grass.ground, readingTree.x, readingTree.z, 2, seeded(62), () =>
		greatTree(b, readingTree.x, readingTree.z, perch.toArray(), rand)
	);

	pier(b, glow, seeded(51));
	// A tray of ripe bananas by the garden
	b.at(-2.09, 0, 7.35, 0, () => {
		b.box(0.62, 0.05, 0.56, ink.wood, 0, 0.03, 0);
		for (const s of [-1, 1]) {
			b.box(0.62, 0.15, 0.04, ink.woodTop, 0, 0.03, s * 0.28);
			b.box(0.04, 0.15, 0.56, ink.woodTop, s * 0.31, 0.03, 0);
		}
	});
	const low = seeded(33);
	fern(b, 1.3, -6.6, 1, low);
	mushrooms(glow, b, 1.8, -6.0);
	source(b, low);
	// Widest where it goes over the edge
	const wide = (t: number) => 0.8 + 0.1 * Math.sin(t * 17) * (1 - t) + 0.15 * t ** 4;
	for (const [more, y, color] of [
		[0.3, 0.026, ink.earth],
		[0.12, 0.032, ink.foam],
		[0, 0.038, ink.river]
	] as const)
		b.add(
			ribbon(river, (t) => wide(t) + more, y),
			color
		);
	pour(fall, waterfall);
	pour(fall, spring);
	// Stones hold the water together where it leaves the island
	for (const [x, y, z, r] of [
		[-0.78, 0.04, 0.05, 0.32],
		[-0.7, -0.1, 0.36, 0.24],
		[0.68, -0.12, 0, 0.42],
		[0.7, -0.22, 0.34, 0.25]
	])
		boulder(b, riverEnd.x + x, y, riverEnd.z + z, r);

	// The banana garden, from sprout to plant
	for (let i = 0; i < 4; i++) {
		const bx = -1.4 + i * 1.5;
		b.box(1.4, 0.12, 1, ink.woodDark, bx, 0, 6.2);
		b.box(1.28, 0.13, 0.88, ink.earth, bx, 0, 6.2);
		for (let k = 0; k < 4; k++)
			banana(
				b,
				bx - 0.32 + (k % 2) * 0.64,
				5.98 + Math.floor(k / 2) * 0.46,
				0.26 + i * 0.1,
				rand,
				0.1
			);
	}
	jungle(b, glow, grass, {
		at,
		own: [round],
		taken: [
			room,
			[-4.6, -6.4, 1.7, 1.7],
			// Only low plants beside the dock, so the pelican stays in view
			[2.6, -6.5, 2.1, 1.5],
			[dock.x, -7, 1.7, 2],
			[1.1, 6.4, 3.4, 1.1],
			[-3, 6.4, 0.7, 0.7]
		],
		water: river.getPoints(40),
		low: (x) => x < -4
	});
}

const covers = [
	'#b8434a',
	'#27597c',
	'#e8b144',
	'#3f8a5c',
	'#e08a35',
	'#7d4a6b',
	'#3b8f96',
	'#e2d3ae',
	'#7c3a30',
	'#4a6fa0'
];

/** What stands in the library, and what its monkeys do there. */
function furnish(room: Room, crew: Troop, life: Life) {
	const { b, glow } = room;
	platform(room, {
		floor: ['#9c6540', '#8d5836', '#a87049', '#94603c'],
		trim: ink.leaf,
		gaps: [
			['west', 0],
			['south', -3],
			['east', -0.5]
		]
	});
	const rand = seeded(5);
	const wz = -HALF_D + 0.2;
	const wx = -HALF_W + 0.2;
	const quarter = Math.PI / 2;
	const cover = () => covers[Math.floor(rand() * covers.length)];

	const shelves = (w: number, first: number) => {
		b.box(w, 2.26, 0.05, ink.woodDeep, 0, 0, 0.03);
		for (const s of [-1, 1]) {
			b.box(0.09, 2.26, 0.44, ink.wood, (s * w) / 2, 0, 0.23);
			b.box(0.05, 1.96, 0.02, ink.woodTop, (s * w) / 2, 0.15, 0.455);
		}
		b.box(w + 0.2, 0.1, 0.54, ink.woodTop, 0, 2.26, 0.25);
		b.box(w + 0.24, 0.05, 0.74, ink.leaf, 0, 2.42, 0.27, [0.16, 0, 0]);
		b.box(w + 0.24, 0.07, 0.07, ink.leafDark, 0, 2.31, 0.62);
		b.box(w + 0.1, 0.12, 0.48, ink.woodDark, 0, 0, 0.24);
		for (let r = first; r < 4; r++) {
			const y = 0.12 + r * 0.54;
			b.box(w, 0.05, 0.42, ink.woodTop, 0, y, 0.23);
			let a = -w / 2 + 0.1;
			while (a < w / 2 - 0.12) {
				const k = rand();
				if (k < 0.05) {
					// Something other than a book: a skull-white bust, a pot or a small globe
					b.ball(
						0.1,
						['#e2d3ae', '#3b8f96', ink.gold][Math.floor(rand() * 3)],
						a + 0.12,
						y + 0.17,
						0.25,
						1
					);
					b.cyl(0.04, 0.08, 0.07, ink.woodDark, a + 0.12, y + 0.05, 0.25, 7);
					a += 0.27;
				} else if (k < 0.12) {
					for (let i = 0; i < 4; i++)
						b.box(0.3, 0.055, 0.22, cover(), a + 0.17, y + 0.05 + i * 0.057, 0.25, [
							0,
							rand() * 0.3 - 0.15,
							0
						]);
					a += 0.36;
				} else {
					const t = 0.055 + rand() * 0.06;
					const h = 0.27 + rand() * 0.16;
					b.box(t - 0.008, h, 0.27, cover(), a + t / 2, y + 0.05, 0.24 + rand() * 0.03, [
						0,
						0,
						k > 0.95 ? -0.16 : 0
					]);
					if (k > 0.55)
						b.box(
							t - 0.004,
							0.025,
							0.272,
							k > 0.75 ? ink.gold : ink.paper,
							a + t / 2,
							y + 0.05 + h * 0.7,
							0.245
						);
					a += t + (k > 0.95 ? 0.06 : 0);
				}
			}
		}
	};
	/** A bookcase with its own small roof against the rain, and books on both sides. It faces +z before it is turned. */
	const bookcase = (x: number, z: number, ry: number, w: number) =>
		b.at(x, FLOOR, z, ry, () => {
			shelves(w, 0);
			// The lowest shelf on the outside is hidden by the wall.
			b.at(0, 0, 0, Math.PI, () => shelves(w, 1));
		});
	bookcase(-3.55, wz, 0, 2.3);
	bookcase(-1.1, wz, 0, 2.3);
	bookcase(1.35, wz, 0, 2.3);
	bookcase(wx, -2.3, quarter, 2.4);
	bookcase(wx, 2.3, quarter, 2.4);
	vine(b, -4.5, FLOOR + 2.4, wz + 0.68, 0.9);
	vine(b, 0.12, FLOOR + 2.4, wz + 0.68, 1.3);
	vine(b, wx + 0.68, FLOOR + 2.4, 3.3, 1.2);

	// A notice board behind the reading corner
	stand(b, 3.75, wz, 0, 1.7, 2.3, () => {
		b.box(1.6, 1.05, 0.05, '#b98a55', 0, 0.95, 0.04);
		b.at(0, 0, 0, Math.PI, () => poster(b, 1.6, 1.05, 0.95, '#2c7da3'));
		frame(b, -0.45, 1.9, 0.05, 0, 0.5, 0.66, '#d9c08a', () =>
			b.at(0, 0.05, 0, 0, () => portrait(b, '#8c5230', ink.leaf))
		);
		for (const [x, y, c, r] of [
			[0.05, 1.5, ink.paper, 0.1],
			[0.42, 1.55, '#f3d98b', -0.12],
			[0.15, 1.1, '#a9dbe0', -0.06],
			[0.55, 1.08, ink.paper, 0.14]
		] as const) {
			b.box(0.27, 0.32, 0.015, c, x, y, 0.075, [0, 0, r]);
			b.ball(0.025, ink.red, x, y + 0.29, 0.09, 0);
		}
	});

	// Ladder
	for (const s of [-1, 1])
		b.box(0.07, 2.45, 0.07, ink.bamboo, -0.9 + s * 0.24, FLOOR, -2.95, [-0.13, 0, 0]);
	for (let i = 0; i < 7; i++)
		b.box(0.46, 0.05, 0.07, ink.woodTop, -0.9, FLOOR + 0.25 + i * 0.32, -2.82 - i * 0.043);

	// Rug and the long study table
	b.box(4.7, 0.02, 2.9, '#7c2f3a', 0.3, FLOOR, -0.4);
	b.box(4.45, 0.02, 2.65, ink.gold, 0.3, FLOOR + 0.006, -0.4);
	b.box(4.3, 0.02, 2.5, '#a33e45', 0.3, FLOOR + 0.012, -0.4);
	for (let i = 0; i < 9; i++)
		for (const s of [-1, 1])
			b.box(
				0.18,
				0.02,
				0.18,
				i % 2 ? ink.gold : '#2c7da3',
				-1.6 + i * 0.475,
				FLOOR + 0.018,
				-0.4 + s * 1.05,
				[0, Math.PI / 4, 0]
			);
	const pile = (x: number, y: number, z: number, n: number) => {
		for (let i = 0; i < n; i++) {
			const a = rand() * 0.7 - 0.35;
			b.box(0.34, 0.065, 0.25, cover(), x, y + i * 0.068, z, [0, a, 0]);
			b.box(0.32, 0.045, 0.252, ink.paper, x + 0.012, y + 0.01 + i * 0.068, z, [0, a, 0]);
		}
	};
	const openBook = (x: number, z: number, ry: number, c: string) =>
		b.at(x, 0, z, ry, () => {
			b.box(0.46, 0.02, 0.32, c, 0, 0, 0);
			for (const s of [-1, 1]) {
				b.box(0.2, 0.035, 0.28, ink.paper, s * 0.105, 0.012, 0, [0, 0, s * 0.06]);
				for (let i = 0; i < 4; i++)
					b.box(0.14, 0.005, 0.012, '#a59c86', s * 0.105, 0.048, -0.09 + i * 0.055, [
						0,
						0,
						s * 0.06
					]);
			}
		});
	bench(b, 0.3, -0.4, 0, 3.3, 1.15, () => {
		for (const s of [-1, 1]) tools.lamp(b, glow, s * 0.42, 0, -0.02);
		pile(1.38, 0, -0.28, 6);
		pile(-1.35, 0, 0.3, 4);
		pile(0.02, 0, 0.36, 3);
		openBook(-0.75, -0.3, 0, ink.red);
		openBook(0.95, 0.28, Math.PI, ink.leaf);
		for (const [x, z, r] of [
			[-1.15, -0.22, 0.4],
			[1.42, 0.3, -0.3],
			[0.42, -0.4, 0.2]
		])
			b.box(0.24, 0.012, 0.32, ink.paper, x, 0, z, [0, r, 0]);
		b.cyl(0.05, 0.06, 0.09, ink.navy, -0.33, 0, -0.42, 8);
		b.box(0.015, 0.24, 0.015, ink.paper, -0.32, 0.06, -0.42, [0, 0, -0.4]);
		// A banana in a bowl keeps everyone going
		b.cyl(0.18, 0.09, 0.09, '#3b8f96', 0.75, 0, -0.12, 10);
		b.banana(0.2, 0.75, 0.13, -0.12, [0, 0.5, 0]);
	});
	const stool = (x: number, z: number, c: string) => {
		b.cyl(0.2, 0.2, 0.07, c, x, FLOOR + 0.35, z, 12);
		for (let i = 0; i < 4; i++)
			b.box(
				0.05,
				0.36,
				0.05,
				ink.woodDark,
				x + Math.sin(i * 1.57 + 0.8) * 0.15,
				FLOOR,
				z + Math.cos(i * 1.57 + 0.8) * 0.15
			);
	};
	stool(-0.45, -1.3, ink.leaf);
	stool(1.25, 0.5, ink.leaf);
	stool(-0.7, 0.52, '#7c2f3a');

	// Reading corner: armchair, side table, lamp, globe
	const [rx, rz] = [3.5, -2.45];
	b.cyl(1.25, 1.25, 0.02, '#2c6e78', rx + 0.1, FLOOR, rz + 0.45, 20);
	b.cyl(1.1, 1.1, 0.02, '#3b8f96', rx + 0.1, FLOOR + 0.008, rz + 0.45, 20);
	b.box(1, 0.36, 0.85, ink.orange, rx, FLOOR + 0.06, rz);
	b.box(0.72, 0.1, 0.72, '#f7b45c', rx, FLOOR + 0.38, rz + 0.06);
	b.box(1, 0.8, 0.24, ink.orange, rx, FLOOR + 0.3, rz - 0.4);
	for (const s of [-1, 1]) {
		b.box(0.2, 0.58, 0.88, '#d67f26', rx + s * 0.5, FLOOR + 0.06, rz);
		for (const t of [-1, 1])
			b.box(0.08, 0.08, 0.08, ink.woodDark, rx + s * 0.5, FLOOR, rz + t * 0.35);
	}
	for (let i = 0; i < 3; i++)
		b.ball(0.025, '#a8601a', rx - 0.25 + i * 0.25, FLOOR + 0.82, rz - 0.27, 0);
	b.cyl(0.03, 0.03, 1.75, ink.gold, rx + 1, FLOOR, rz - 0.6, 8);
	b.cyl(0.18, 0.2, 0.05, ink.woodDark, rx + 1, FLOOR, rz - 0.6, 12);
	glow.cyl(0.15, 0.3, 0.32, '#ffe0a0', rx + 1, FLOOR + 1.7, rz - 0.6, 14);
	b.cyl(0.28, 0.28, 0.05, ink.woodTop, 2.45, FLOOR + 0.5, rz + 0.1, 12);
	b.cyl(0.05, 0.16, 0.5, ink.woodDark, 2.45, FLOOR, rz + 0.1, 8);
	pile(2.42, FLOOR + 0.55, rz + 0.1, 2);
	b.cyl(0.055, 0.045, 0.1, ink.paper, 2.6, FLOOR + 0.55, rz + 0.25, 8);
	// Globe in a wooden cradle
	for (let i = 0; i < 3; i++)
		b.box(
			0.06,
			0.55,
			0.06,
			ink.woodDark,
			4.4 + Math.sin(i * 2.1) * 0.22,
			FLOOR,
			1.05 + Math.cos(i * 2.1) * 0.22
		);
	b.ring(0.42, 0.035, ink.gold, 4.4, FLOOR + 0.72, 1.05, [quarter, 0, 0]);
	// It turns when someone gives it a push.
	const globe = crew.loose('skull', '#2f8fb0', [0.36, 0.36, 0.36]);
	globe.position.set(4.4, FLOOR + 0.76, 1.05);
	for (const [a, e, s] of [
		[0.4, 0.4, 0.17],
		[1.6, 0.1, 0.2],
		[2.9, 0.5, 0.15],
		[4.2, 0, 0.18],
		[5.2, 0.6, 0.14],
		[0.9, -0.3, 0.12]
	])
		crew.hang(
			'ball',
			globe,
			ink.lime,
			[s, s, s],
			[Math.sin(a) * Math.cos(e) * 0.25, Math.sin(e) * 0.25, Math.cos(a) * Math.cos(e) * 0.25]
		);
	const spin = { speed: 0, then: 0 };

	// Card catalogue under the left window side
	b.at(4.3, FLOOR, 2.6, -quarter, () => {
		slab(b, 1.6, 0.08, 0.6, 0, 0.95, 0);
		b.box(1.5, 0.95, 0.52, ink.wood, 0, 0, 0);
		for (let r = 0; r < 4; r++)
			for (let c = 0; c < 5; c++) {
				b.box(0.26, 0.18, 0.03, ink.woodTop, -0.58 + c * 0.29, 0.08 + r * 0.215, 0.26);
				b.box(0.1, 0.06, 0.02, ink.paper, -0.58 + c * 0.29, 0.17 + r * 0.215, 0.28);
				b.ball(0.02, ink.gold, -0.58 + c * 0.29, 0.13 + r * 0.215, 0.29, 0);
			}
	});
	pile(4.3, FLOOR + 1.03, 2.15, 4);
	potted(b, 4.3, FLOOR + 1.03, 3, 0.7, '#b8434a');

	// The typewriter that started it all, with everything typed so far
	const [mx, mz] = [-0.7, 3.1];
	bench(
		b,
		mx,
		mz,
		0,
		1.6,
		0.85,
		() => {
			b.box(0.5, 0.14, 0.36, ink.red, -0.15, 0, 0.04);
			b.box(0.44, 0.03, 0.18, ink.dark, -0.15, 0.12, -0.07, [0.25, 0, 0]);
			for (let r = 0; r < 3; r++)
				for (let c = 0; c < 7; c++)
					b.box(
						0.035,
						0.02,
						0.035,
						ink.paper,
						-0.33 + c * 0.06,
						0.15 + r * 0.012,
						-0.13 + r * 0.05
					);
			b.cyl(0.06, 0.06, 0.6, ink.dark, -0.15, -0.1, 0.16, 8, [0, 0, quarter]);
			b.box(0.32, 0.34, 0.015, ink.paper, -0.15, 0.22, 0.19, [0.2, 0, 0]);
			for (let i = 0; i < 12; i++)
				b.box(0.28, 0.024, 0.37, i % 2 ? ink.paper : '#ded2b4', 0.52, i * 0.025, 0, [
					0,
					rand() * 0.5 - 0.25,
					0
				]);
			b.banana(0.13, -0.62, 0.035, 0.15, [quarter, 0, 0]);
		},
		0.66
	);
	stool(mx - 0.15, mz - 0.75, ink.orange);
	for (let i = 0; i < 9; i++)
		b.box(
			0.22,
			0.008,
			0.29,
			i % 2 ? ink.paper : '#ded2b4',
			0.5 + rand() * 1.5,
			FLOOR + 0.004 * i,
			2.1 + rand() * 1.5,
			[0, rand() * 6, 0]
		);
	b.cyl(0.18, 0.14, 0.34, ink.steelLight, 0.5, FLOOR, 3.45, 10);
	for (let i = 0; i < 5; i++)
		b.ball(
			0.07,
			ink.paper,
			0.42 + (i % 3) * 0.08,
			FLOOR + 0.36 + (i % 2) * 0.05,
			3.4 + (i % 2) * 0.1,
			0
		);

	// Cushions and piles for the floor readers, scrolls, crates of new books
	b.cyl(0.36, 0.38, 0.14, '#2c7da3', 2.05, FLOOR, 2.05, 14);
	b.cyl(0.33, 0.35, 0.12, ink.gold, 3.4, FLOOR, 2.1, 14);
	pile(2.85, FLOOR, 1.5, 6);
	pile(3.0, FLOOR, 2.85, 5);
	pile(-3.85, FLOOR, 1.15, 9);
	pile(-4.0, FLOOR, 3.55, 6);
	pile(-2.55, FLOOR, -2.75, 8);
	crate(b, -1.95, 3.45, 0.55);
	pile(-1.95, FLOOR + 0.55, 3.45, 3);
	b.cyl(0.17, 0.15, 0.5, ink.woodTop, 2.35, FLOOR, -3.4, 10);
	for (let i = 0; i < 6; i++)
		b.cyl(
			0.035,
			0.035,
			0.6,
			ink.paper,
			2.35 + Math.sin(i) * 0.09,
			FLOOR + 0.2,
			-3.4 + Math.cos(i) * 0.09,
			6,
			[Math.cos(i) * 0.15, 0, -Math.sin(i) * 0.15]
		);
	potted(b, -3.95, FLOOR, -1.05, 1.0);

	const [px, pz] = [HALF_W + 0.35, HALF_D + 0.35];
	// These two stand on the corners of the wall, as the way between it and the river is narrow.
	lampPost(b, glow, HALF_W, HALF_D, Math.PI * 1.25);
	lampPost(b, glow, -px, pz, 2.36, 3.3);
	lampPost(b, glow, HALF_W, -HALF_D, -0.79, 3.3);
	b.cyl(0.05, 0.08, 3.4, ink.bamboo, -px, 0, -pz, 7);
	garland(b, glow, [-px, 3.35, -pz], [HALF_W, 3.25, -HALF_D], 0.4, 17);
	garland(b, glow, [-px, 3.35, -pz], [-px, 3.25, pz], 0.4, 15);

	const y = FLOOR;
	const reader = new Monkey(crew, { fur: '#4a3226', top: '#e2d3ae', glasses: true });
	const student = new Monkey(crew, { fur: '#c07a3a', face: '#ffc79c', top: '#7d4a6b' });
	const scholar = new Monkey(crew, {
		fur: '#c9c2b4',
		face: '#f09a78',
		top: '#3b8f96',
		glasses: true,
		mane: '#f1ece0'
	});
	const sleeper = new Monkey(crew, { fur: '#6b4630', bib: ink.navy, top: ink.gold });
	const climber = new Monkey(crew, { fur: '#7a4a2c', top: ink.leafLight, cap: ink.red });
	climber.place(-0.9, y + 0.7, -2.6, Math.PI);
	climber.hang('box', climber.hands[1], ink.orange, [0.08, 0.3, 0.22], [0, -0.08, 0]);
	const typist = new Monkey(crew, { fur: '#3f3a3a', face: '#eba578' });
	const small = new Monkey(crew, { fur: '#a2673a', top: ink.red });
	small.size = 0.85;
	const thinker = new Monkey(crew, {
		fur: '#c9c2b4',
		face: '#f09a78',
		top: '#7d4a6b',
		glasses: true
	});
	const teller = new Monkey(crew, { fur: '#5e3d2a', bib: ink.leaf, top: ink.paper });
	// One reads upside down, hanging from the big tree
	const hanger = new Monkey(crew, { fur: '#8c5230', mane: ink.orange });
	hanger.place(perch.x, perch.y, perch.z);
	hanger.root.rotation.z = Math.PI;
	hanger.body.position.y = 0.42;
	hanger.aloft();
	hanger.book('#3f8a5c');

	/** How a book lies on a table. */
	const flat: Size = [-quarter, 0, 0];
	const novel = bookTool(crew, '#b8434a', 2.42, y + 0.71, rz + 0.1);
	const armchairSpot = new Spot(crew, {
		name: 'armchair',
		at: [rx, y, rz + 0.24],
		facing: 0,
		door: 'armchair',
		ask: 'byArmchair',
		next: ['nap on the table', 'reading at the bookcase'],
		mime: 'read',
		fills: 'rest',
		// Over the corner of the chair
		tail: [1.9, 0.65, 0.95],
		tool: novel,
		settle(who) {
			who.sit(0.46).holdBook();
		},
		act(who, t) {
			who.head.rotation.y = Math.sin(t * 0.8) * 0.1;
			novel.node.rotation.z = Math.sin(t * 0.5) * 0.03;
			// Now and then a page is turned.
			const turn = Math.max(0, Math.sin(t * 0.9) - 0.85) / 0.15;
			who.grab(1, 0.24 - turn * 0.34, 0.05 + turn * 0.14, 0.5 - turn * 0.06);
		}
	});

	const quill = new Tool(crew, 'hand', [-0.12, y + 0.76, -0.75], [1.07, 0.3, 0]);
	crew.hang('box', quill.node, ink.paper, [0.025, 0.24, 0.025], [0, 0.03, 0.04], [0.5, 0, 0]);
	const deskSpot = new Spot(crew, {
		name: 'writing',
		at: [-0.45, y, -1.27],
		facing: 0,
		door: 'writing',
		ask: 'byWriting',
		next: ['typewriter', 'looking for a book'],
		fills: 'make',
		desk: { at: [-0.84, y + 0.79, -0.72], turn: flat },
		tool: quill,
		settle(who) {
			who.sit(0.42);
		},
		act(who, t) {
			const write = spell(t, 6, 4.2);
			who.work(0, -0.85, -0.6, -0.2);
			who.work(
				1,
				-0.96 + write * (0.06 + Math.sin(t * 9) * 0.028),
				-0.6,
				write * Math.sin(t * 4) * 0.055
			);
			who.body.rotation.x = 0.14;
			who.look(0, 0, 0.6 - write * 0.9);
			who.head.rotation.x = write * 0.3 - 0.03;
		}
	});

	const studySpot = new Spot(crew, {
		name: 'studying',
		at: [1.25, y, 0.47],
		facing: Math.PI,
		door: 'studying',
		ask: 'byStudying',
		next: ['writing', 'globe'],
		fills: 'learn',
		desk: { at: [1.72, y + 0.79, 0], turn: [-quarter, 0, 0.2] },
		settle(who) {
			who.sit(0.42);
		},
		act(who, t) {
			who.work(1, -0.95, -0.55, Math.sin(t * 0.8) * 0.08);
			who.work(0, -0.7, -1.7, 0.2);
			who.head.rotation.set(0.3, Math.sin(t * 0.55 + 2) * 0.17, 0);
		}
	});

	const napSpot = new Spot(crew, {
		name: 'nap on the table',
		at: [-0.7, y, 0.5],
		facing: Math.PI,
		door: 'nap',
		next: ['looking for a book'],
		deaf: true,
		fills: 'rest',
		settle(who) {
			who.sit(0.42);
		},
		act(who, t) {
			who.body.rotation.x = 0.5 + Math.sin(t * 1.2) * 0.014;
			who.head.rotation.set(0.35, 0, 0.5);
			who.look(0.08 + Math.sin(t * 1.2) * 0.08, 1, -0.9);
			who.work(0, -1.5, -0.3, 0.2);
			who.work(1, -1.5, -0.6, -0.2);
		}
	});

	const typewriterSpot = new Spot(crew, {
		name: 'typewriter',
		at: [mx - 0.15, y, mz - 0.73],
		facing: 0,
		door: 'typewriter',
		ask: 'byTypewriter',
		next: ['sorting pages'],
		fills: 'make',
		settle(who) {
			who.sit(0.42);
		},
		act(who, t) {
			const typing = spell(t, 9, 6.5);
			who.work(0, -0.95 + typing * Math.max(0, Math.sin(t * 13)) * -0.12, -0.5);
			who.work(1, -0.95 + typing * Math.max(0, Math.sin(t * 11 + 2)) * -0.12, -0.5);
			// Listens up when it stops to think
			who.look(0, 0, 0.7 - typing);
			who.head.rotation.set(
				typing * (0.17 + Math.sin(t * 6) * 0.022) - 0.01,
				(1 - typing) * Math.sin(t * 2.2) * 0.28,
				0
			);
		}
	});

	const picture = bookTool(crew, ink.gold, 2.3, y + 0.02, 2.85);
	const listeningSpot = new Spot(crew, {
		name: 'listening cushion',
		at: [2.05, y + 0.12, 2.05],
		facing: 0.9,
		door: 'listening',
		ask: 'byListening',
		swivel: 1.4,
		next: ['globe', 'looking for a book'],
		mime: 'read',
		fills: 'play',
		desk: { at: [1.82, y + 0.02, 2.66], turn: [-quarter, 0, 0.6] },
		tool: picture,
		settle(who) {
			who.squat().holdBook();
			// All ears for the story
			who.look(0, 0, 0.9);
		},
		act(who, t) {
			who.head.rotation.y = Math.sin(t * 0.9) * 0.22;
			picture.node.rotation.z = Math.sin(t) * 0.05;
		}
	});

	const storySpot = new Spot(crew, {
		name: 'story cushion',
		at: [3.4, y + 0.1, 2.1],
		facing: -0.9,
		door: 'story',
		ask: 'southEast',
		swivel: 1.4,
		next: ['armchair', 'reading at the bookcase'],
		mime: 'read',
		fills: 'play',
		desk: { at: [2.84, y + 0.02, 1.8], turn: [-quarter, 0, -0.4] },
		tail: [0.2, 0.7, 1.35],
		tool: bookTool(crew, '#27597c', 3.7, y + 0.02, 1.7),
		settle(who) {
			who.squat().holdBook();
		},
		act(who, t) {
			// Reads aloud
			who.look(Math.max(0, Math.sin(t * 7) * Math.sin(t * 2.3)) * 0.7, 0, 0.3);
			who.head.rotation.set(0.1, Math.sin(t * 1.3) * 0.14, 0);
		}
	});

	const globeSpot = new Spot(crew, {
		name: 'globe',
		at: [3.75, y, 0.35],
		facing: 0.75,
		door: 'globe',
		ask: 'byGlobe',
		next: ['looking for a book', 'studying'],
		mime: 'big',
		fills: 'learn',
		act(who, t) {
			// A push now and then, and in between it watches the world go round
			const at = t % 5;
			const push = smooth(at / 0.35) * (1 - smooth((at - 0.5) / 0.5));
			who.grab(1, 0.34 - push * 0.5, 0.24, 0.42);
			if (at > 0.3 && at < 0.45) spin.speed = 5;
			who.head.rotation.set(0.12, Math.sin(t * 0.7) * 0.1, Math.sin(t * 0.4) * 0.06);
			who.look(push * 0.4, 0, 0.3 + push * 0.4);
		}
	});

	// Sticking out from the shelf within reach, spines to the room
	const novels = (x: number, ...covers: string[]) =>
		covers.map(
			(cover, i) =>
				new Item(crew, 'book', { at: [x + i * 0.2, y + 0.72, -3.42], turn: [0, quarter, 0] }, cover)
		);
	const tale = bookTool(crew, '#e08a35', 0.62, y + 0.02, -2.85);
	const shelfSpot = new Spot(crew, {
		name: 'reading at the bookcase',
		at: [1.35, y, -2.7],
		facing: Math.PI,
		door: 'shelf',
		ask: 'byShelf',
		next: ['armchair', 'studying'],
		fills: 'learn',
		store: novels(1.55, ink.gold, '#3f8a5c'),
		tail: [0, -1.4, 1],
		tool: tale,
		settle: (who) => who.holdBook(),
		act(who, t) {
			const turn = spell(t, 8, 0.5, 0.5);
			who.grab(1, 0.24 - turn * 0.34, 0.05 + turn * 0.14, 0.5 - turn * 0.06);
			// Looks up at the shelves between two pages
			const up = spell(t + 3, 11, 2.5);
			who.head.rotation.set(0.22 - up * 0.5, Math.sin(t * 0.6) * (0.08 + up * 0.2), 0);
			who.look(0, 0, up * 0.6);
		}
	});
	const searchSpot = new Spot(crew, {
		name: 'looking for a book',
		at: [-3.35, y, -2.7],
		facing: Math.PI,
		door: 'search',
		ask: 'bySearch',
		next: ['armchair', 'studying', 'listening cushion'],
		fills: 'learn',
		store: novels(-3.18, '#27597c', '#e08a35', '#b8434a'),
		tail: [0.2, -0.7, 1.5],
		act(who, t) {
			// The finger goes along one shelf and then the next
			const along = Math.sin(t * 0.55);
			const high = Math.sin(t * 0.21) * 0.24;
			who.grab(1, 0.12 + along * 0.26, 0.38 + high, 0.5);
			who.head.rotation.set(-0.14 - high * 0.5, along * -0.28, 0);
			who.look(0, 0, 0.35);
		}
	});

	const page = new Tool(crew, 'hand', [1.45, y + 0.05, 3.15], [quarter, 0, 0.5]);
	crew.hang('box', page.node, ink.paper, [0.2, 0.27, 0.012], [0, -0.02, 0.1]);
	const pagesSpot = new Spot(crew, {
		name: 'sorting pages',
		at: [0.95, y, 3.05],
		facing: 1.3,
		door: 'sorting',
		ask: 'bySorting',
		swivel: 1.4,
		next: ['typewriter', 'writing'],
		mime: 'read',
		fills: 'play',
		tail: [0, -0.8, -0.4],
		tool: page,
		settle(who) {
			who.squat();
		},
		act(who, t) {
			// Holds a page up to the light, and turns it over
			const up = spell(t, 7, 3.5);
			who.grab(1, 0.26, 0 + up * 0.32, 0.46);
			who.level(1);
			page.node.rotation.y = Math.sin(t * 0.9) * 0.5 * up;
			who.head.rotation.set(0.25 - up * 0.3, -0.12 * up, 0);
			who.look(0, 0, up * 0.7);
		}
	});
	life
		.add(reader, armchairSpot, [globeSpot, shelfSpot])
		.add(student, deskSpot, [searchSpot, pagesSpot])
		.add(scholar, studySpot, [shelfSpot, deskSpot])
		.add(sleeper, napSpot, [armchairSpot])
		.add(typist, typewriterSpot, [pagesSpot, deskSpot])
		.add(small, listeningSpot, [globeSpot, pagesSpot])
		.add(teller, storySpot, [armchairSpot, typewriterSpot])
		.add(thinker, shelfSpot, [studySpot, globeSpot]);
	// The one on the ladder is higher up, so there is a bit more room behind it.
	life.fixtures.push({ x: -0.9, z: -2.6, facing: Math.PI, apart: 0.72 });

	return (t: number, lit: number) => {
		const dt = Math.min(0.1, Math.max(0, t - spin.then));
		spin.then = t;
		spin.speed *= Math.exp(-dt * 0.8);
		globe.rotation.y += spin.speed * dt;
		globe.scale.setScalar(Math.max(0.0001, lit));
		const stretch = Math.sin(t * 0.7) * 0.5 + 0.5;
		climber.work(1, -1.75 - stretch * 0.6, -0.35);
		climber.work(0, -1.5, -0.5);
		climber.hips[1].rotation.x = -0.7;
		climber.knees[1].rotation.x = 0.9;
		climber.head.rotation.x = -0.25;
		hanger.root.rotation.set(Math.sin(t * 1.1) * 0.055, 0.5, Math.PI + Math.sin(t * 0.9) * 0.044);
	};
}

/** The monkeys around the platform, and the light that runs down the river. */
function outdoors(crew: Troop, life: Life) {
	const gardener = new Monkey(crew, {
		fur: '#5e3d2a',
		bib: '#3b8f96',
		top: ink.red,
		cap: ink.bamboo,
		straw: true
	});
	const can = new Tool(crew, 'hand', [-3.1, 0.47, 6.1], [0, 0.6, 0]);
	const water = wateringCan(crew, can.node, can.loose);
	const grip = new Vector3(0.23, 0.24, 0.5);
	const bananas = [0, 1].map(
		(i) =>
			new Item(crew, 'banana', { at: [-2.2 + i * 0.22, 0.13, 7.18], turn: [Math.PI / 2, 0, 0.3] })
	);
	const gardenSpot = new Spot(crew, {
		name: 'banana garden',
		at: [-2.5, 0, 6.4],
		facing: 1.4,
		door: 'watering',
		next: ['armchair', 'nap on the table'],
		mime: 'eat',
		fills: 'make',
		store: bananas,
		rim: true,
		tail: [0.4],
		tool: can,
		act(who, t) {
			who.root.rotation.y = 0.9 + Math.sin(t * 0.8) * 0.28;
			who.grab(1, grip.x, grip.y, grip.z);
			who.level(1);
			// Pours for a while, then lifts the can to look
			water(t, 0.08 + spell(t, 7, 4.6) * 0.62, grip);
			who.grab(0, -0.34, 0, 0.28);
			who.head.rotation.x = 0.25;
		}
	});
	life.add(gardener, gardenSpot);
	const glints = Array.from({ length: 30 }, () =>
		crew.loose('spark', '#58d5ea', [0.05, 0.01, 0.42])
	);
	const flow = new Track(river);
	const splashes = [spray(crew, waterfall, 26, 0, 1), spray(crew, spring, 8, 9, 0.6)];

	return (t: number, lit: number) => {
		glints.forEach((g, i) => {
			g.rotation.y = flow.at((i / glints.length + t * 0.045) % 1, g.position);
			g.position.x += Math.sin(i * 2.4) * 0.26;
			g.position.y = 0.046;
			g.scale.setScalar(lit);
		});
		for (const splash of splashes) splash(t, lit);
	};
}

/**
 * Where monkeys can walk. There is no way around the east side: between the river and the lamp posts at its
 * corners a monkey would step into the one or walk through the other.
 */
const trail: Trail = {
	points: {
		westGate: [-5, 0],
		northWest: [-2.2, -1.8],
		west: [-2.15, 0],
		southWest: [-2.05, 1.44],
		southEast: [2.65, 0.85],
		eastRoom: [2.55, -0.5],
		northEast: [2.45, -1.35],
		tableNorth: [1.5, -1.8],
		pages: [0.85, 2.1],
		southRoom: [-2.9, 2.6],
		southGate: [-2.95, 4.05],
		south: [-2.9, 5.1],
		garden: [-2.95, 5.6],
		outWest: [-6.2, -0.4],
		outNorthWest: [-6.05, -4.85],
		beforeRoots: [-4.9, -4.8],
		overRoots: [-4.4, -4.65],
		behindShelves: [-3.8, -4.75],
		dock: [-1.2, -4.95],
		eastGate: [5, -0.5],
		east: [5.75, -0.5],
		bridgeOut: [-7.5, 0],
		bridgeBack: [-7, 4.9],
		// Where the spots are entered
		armchair: [3.5, -1.1],
		writing: [0, -1.9],
		studying: [1.25, 1.42],
		nap: [-0.3, 1.43],
		typewriter: [-1.6, 1.6],
		listening: [1.2, 2],
		story: [3.2, 1.1],
		globe: [3.75, 0.35],
		shelf: [1.35, -2.7],
		search: [-3.35, -2.7],
		sorting: [0.95, 3.05],
		watering: [-2.5, 6.4],
		// Where someone stands who asks for one
		byArmchair: [2.5, -0.91],
		byWriting: [-1.75, -0.67],
		byStudying: [2.4, -0.33],
		byTypewriter: [0.3, 2.35],
		byListening: [2, 0.9],
		byGlobe: [4.5, -0.45],
		byShelf: [0.15, -2.7],
		bySearch: [-1.85, -2.45],
		bySorting: [0.9, 1.95]
	},
	ways: [
		['bridgeOut', 'outWest', 'westGate', 'west'],
		['westGate', 'southWest'],
		['northWest', 'west', 'southWest', 'southRoom', 'southGate', 'south', 'garden', 'watering'],
		['southGate', 'watering'],
		['northWest', 'writing', 'tableNorth', 'northEast', 'eastRoom', 'southEast'],
		['southWest', 'nap', 'studying', 'southEast'],
		['outWest', 'outNorthWest', 'beforeRoots', 'overRoots', 'behindShelves', 'dock'],
		['south', 'bridgeBack'],
		// Short cuts, so nobody takes a detour within the room
		['eastRoom', 'armchair', 'eastGate', 'east'],
		['northEast', 'armchair', 'globe', 'eastRoom', 'eastGate'],
		['globe', 'story'],
		['globe', 'southEast'],
		['studying', 'pages', 'listening', 'studying'],
		['pages', 'sorting', 'listening'],
		['west', 'typewriter', 'southWest'],
		['southRoom', 'typewriter', 'nap'],
		['tableNorth', 'shelf', 'writing'],
		['northWest', 'search'],
		['eastRoom', 'byArmchair', 'northEast'],
		['globe', 'byGlobe', 'armchair', 'byArmchair', 'shelf'],
		['eastGate', 'byGlobe', 'eastRoom', 'byStudying', 'southEast', 'byListening', 'studying'],
		['globe', 'byStudying', 'story'],
		['eastRoom', 'byListening', 'listening'],
		['west', 'byWriting', 'northWest', 'bySearch', 'writing', 'byShelf', 'shelf'],
		['northWest', 'byShelf', 'tableNorth'],
		['nap', 'byTypewriter', 'pages', 'bySorting', 'listening'],
		['nap', 'bySorting', 'studying'],
		['sorting', 'byTypewriter', 'west']
	]
};

export const library: Island = {
	id: 'library',
	name: 'Library',
	paint: '#0d6b52',
	at,
	signs: [
		[0.6, 8.1, 0],
		[9.4, 0, Math.PI / 2],
		[-9.25, -4.2, -Math.PI / 2 - 0.28],
		// Beside the dock
		[3.3, -8.1, Math.PI]
	],
	pools: [
		[4.9, 3.9, 4],
		[-4.9, 3.9, 4],
		[0.3, -0.4, 6.5],
		[4.4, -2.9, 2.6]
	],
	benches: {},
	trail,
	land: ({ land, glow, water }) => landscape(land, glow, water),
	furnish({ room, glow }, crew) {
		const life = new Life(crew, at, trail, 12);
		const acts = [furnish({ b: room, glow }, crew, life), outdoors(crew, life)];
		return (t, lit) => acts.forEach((act) => act(t, lit));
	}
};
