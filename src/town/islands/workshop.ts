import {
	barrel,
	bench,
	clutter,
	crate,
	cupboard,
	desk,
	frame,
	garland,
	lampPost,
	portrait,
	poster,
	shavings,
	slab,
	stand,
	tools
} from '../furniture';
import { Object3D, Vector3 } from 'three';
import { ink, seeded, type Batch } from '../kit';
import { jungle, lawn, rock, room, sand } from '../land';
import { Item } from '../items';
import { Life } from '../life';
import { loop, places } from '../map';
import { KNEES_OUT, Monkey } from '../monkey';
import type { Troop } from '../crowd';
import { spell } from '../ease';
import { greatTree, potted } from '../plants';
import { FLOOR, HALF_D, HALF_W, platform, type Room } from '../platform';
import { toolbox } from '../props';
import { rootedAt } from '../roots';
import { bookTool, Spot, Tool, type Trail } from '../spots';
import type { Island } from '.';

const at = places.workshop;

/** The big tree with its deck, and the end of the bough that a monkey swings from. */
const lookoutTree = { x: 5.2, z: -6.4 };
const swingFrom = new Vector3(7.2, 4.1, -5.7);
const deck = new Vector3(5.2, 2.7, -5.45);

/** The sandy path through the back of the workshop and around the forge's side. */
const round = loop([
	[0.45, -4.8],
	[0.45, -3.4],
	[-0.6, -2.35],
	[-3.3, -2.25],
	[-5, -2],
	[-6, -2.7],
	[-5.9, -4.5],
	[-4.4, -4.9],
	[-1.8, -4.9]
]);

/** A handcart full of bananas. */
function cart(b: Batch, x: number, z: number, ry: number) {
	b.at(x, 0, z, ry, () => {
		b.box(1.2, 0.09, 2.1, ink.wood, 0, 0.46, 0);
		for (const s of [-1, 1]) {
			for (const y of [0.55, 0.75]) b.box(0.06, 0.14, 2.1, ink.woodTop, s * 0.6, y, 0);
			for (const y of [0.55, 0.75]) b.box(1.2, 0.14, 0.06, ink.woodTop, 0, y, s * 1.05);
			b.ring(0.42, 0.055, ink.woodDark, s * 0.74, 0.44, 0.1, [0, Math.PI / 2, 0]);
			for (let i = 0; i < 4; i++)
				b.box(0.05, 0.78, 0.05, ink.woodTop, s * 0.74, 0.05, 0.1, [(i * Math.PI) / 4, 0, 0]);
			b.cyl(0.04, 0.04, 1.3, ink.bamboo, s * 0.42, -0.12, 1.65, 6, [1.35, 0, 0]);
		}
		// Side by side in two rows, so each one can be told apart
		const rand = seeded(2);
		for (let i = 0; i < 12; i++)
			b.banana(
				0.27,
				(i % 2 ? 0.27 : -0.27) + (rand() - 0.5) * 0.06,
				0.63 + rand() * 0.05,
				Math.floor(i / 2) * 0.32 - 0.8,
				[(rand() - 0.5) * 0.5, (rand() - 0.5) * 0.3, 0]
			);
	});
}

/** Everything on this island except the platform. */
function landscape(b: Batch, glow: Batch) {
	const rand = seeded(6);
	const grass = lawn(b, 4, rock(b, 9, { at }));
	sand(b, at, [round], rand);
	rootedAt(b, grass.ground, lookoutTree.x, lookoutTree.z, 2, seeded(61), () =>
		greatTree(b, lookoutTree.x, lookoutTree.z, swingFrom.toArray(), rand)
	);
	cart(b, 3.1, 6.2, 1.65);
	b.at(-3.6, 0, 5.9, 0.05, () => {
		for (let i = 0; i < 3; i++) {
			const row = i < 2 ? 0 : 1;
			const col = i - row * 2;
			const y = 0.2 + row * 0.34;
			const z = col * 0.42 + row * 0.21;
			b.rod([-1, y, z], [1, y, z], 0.2, i % 2 ? ink.wood : ink.bark, 9);
			b.rod([-1.01, y, z], [1.01, y, z], 0.15, ink.woodLight, 9);
		}
		// Chopping block
		b.cyl(0.3, 0.34, 0.42, ink.bark, 1.4, 0, 0.45, 9);
		b.cyl(0.26, 0.26, 0.02, ink.woodLight, 1.4, 0.42, 0.45, 9);
		b.rod([1.4, 0.44, 0.45], [1.72, 0.95, 0.45], 0.025, ink.woodTop);
		b.box(0.2, 0.12, 0.04, ink.steelLight, 1.38, 0.4, 0.45, [0, 0, -0.5]);
	});
	jungle(b, glow, grass, {
		at,
		own: [round],
		taken: [
			room,
			[5.2, -6.2, 1.7, 1.8],
			[3.1, 6.5, 2.2, 1.1],
			[-3.8, 6.3, 2.4, 1],
			[-0.6, 6.7, 1.7, 1.4],
			[-2.9, -6.1, 1.2, 1]
		],
		low: (x) => x > 4
	});
}

/** How wide the mouth is while eating: open for the bite, from 0 to 1, and chewing after it. */
const chew = (bite: number, t: number) =>
	bite > 0.7 ? (bite - 0.7) / 0.3 : Math.max(0, Math.sin(t * 9)) * 0.25;

/** Ears a little back, for work that takes care. */
const careful = (who: Monkey) => void who.look(0, 0, -0.35);

/** What stands in the workshop, and what its monkeys do there. */
function furnish(room: Room, crew: Troop, life: Life) {
	const { b, glow } = room;
	platform(room, {
		floor: ['#a88a68', '#9a7c5c', '#b39674', '#a08262'],
		trim: ink.woodTop,
		gaps: [
			['east', 0.4],
			['south', -0.5],
			['north', 0.45],
			['west', -2]
		]
	});
	const wz = -HALF_D + 0.25;
	const wx = -HALF_W + 0.25;
	const quarter = Math.PI / 2;

	// Along the back: a tall cupboard, a desk and the tool stand

	desk(b, -2.2, wz + 0.5, 0, 2.5, () => {
		tools.board(b, 0.1, 0.05, 0.75, 0.42, 0.1);
		tools.chisel(b, -0.05, 0.05, 0.6);
		// Drill press
		b.box(0.26, 0.05, 0.3, ink.steel, -1, 0, 0);
		b.box(0.07, 0.62, 0.07, ink.steel, -1, 0.05, -0.1);
		b.box(0.16, 0.16, 0.34, ink.steelLight, -1, 0.5, 0.02);
		b.cyl(0.02, 0.02, 0.2, ink.dark, -1, 0.31, 0.12, 6);
		tools.bucket(b, 0.85, -0.15);
		b.cyl(0.05, 0.05, 0.2, ink.steelLight, 0.55, 0, -0.25, 8);
		b.cyl(0.05, 0.05, 0.15, ink.orange, 0.42, 0, -0.28, 8);
		tools.lamp(b, glow, -0.62, 0, -0.25, ink.orange);
		shavings(b, 0.35, 0, 0.2, 0.22, 9);
	});
	// The board that rates each turn of a battle
	stand(b, -2.5, wz - 0.02, 0, 1.95, 2.55, () => {
		b.box(1.75, 1.05, 0.07, ink.woodTop, 0, 1.32, 0.06);
		b.box(1.62, 0.92, 0.06, ink.dark, 0, 1.385, 0.08);
		// The back is painted for whoever walks past outside.
		b.at(0, 0, 0, Math.PI, () => poster(b, 1.75, 1.05, 1.32, '#2c7da3'));
	});
	[0.3, 0.55, 0.42, 0.72, 0.22, 0.6, 0.5].forEach((h, i) =>
		glow.box(
			0.14,
			h,
			0.03,
			h > 0.48 ? '#7fe0a0' : h > 0.35 ? '#ffd766' : '#ff8d7a',
			-3.15 + i * 0.215,
			1.63,
			wz + 0.105
		)
	);
	// Every tool has its own peg
	stand(b, 2.4, wz - 0.02, 0, 2.2, 2.55, () => {
		b.box(2.1, 1.3, 0.05, ink.woodLight, 0, 1.05, 0.05);
		b.at(0, 0, 0, Math.PI, () => poster(b, 2, 1.2, 1.1, '#b8434a'));
		b.box(2.15, 0.06, 0.34, ink.woodTop, 0, 0.62, 0.12);
		clutter(b, -0.95, 0.95, 0.68, 0.14, 0.32);
		for (let i = 0; i < 7; i++) {
			const x = -0.87 + i * 0.29;
			const y = 2.12;
			b.cyl(0.015, 0.015, 0.07, ink.dark, x, y + 0.03, 0.1, 5, [quarter, 0, 0]);
			if (i === 0 || i === 4) {
				b.box(0.045, 0.42, 0.04, ink.woodTop, x, y - 0.4, 0.11);
				b.box(0.21, 0.1, 0.07, ink.steel, x, y - 0.03, 0.11);
			} else if (i === 1 || i === 5) {
				b.box(0.06, 0.3, 0.02, ink.steelLight, x, y - 0.55, 0.1);
				b.cyl(0.035, 0.03, 0.18, i === 1 ? ink.orange : ink.red, x, y - 0.25, 0.11, 7);
			} else if (i === 2) {
				b.box(0.16, 0.6, 0.02, ink.steelLight, x, y - 0.75, 0.1);
				b.box(0.15, 0.17, 0.04, ink.woodDark, x, y - 0.15, 0.105);
			} else if (i === 3) {
				b.ring(0.11, 0.025, ink.steel, x, y - 0.12, 0.1);
				b.box(0.05, 0.36, 0.03, ink.steel, x, y - 0.58, 0.1);
			} else {
				b.box(0.03, 0.62, 0.03, ink.gold, x, y - 0.62, 0.1);
				b.box(0.24, 0.03, 0.03, ink.gold, x, y - 0.62, 0.1);
			}
		}
	});

	// Along the left: a second cupboard, and plans for a treehouse over the drawing desk
	cupboard(b, wx + 0.3, 3.2, quarter, 1.15, 2.2);
	stand(b, wx, 0.55, quarter, 2.7, 2.6, () => {
		b.at(0, 0, 0, Math.PI, () => poster(b, 2.4, 1.1, 1.2, '#3f8a5c'));
		frame(b, -0.45, 2.3, 0.04, 0, 1.6, 1.1, '#22557f', () => {
			for (const [x, y, w, h] of [
				[-0.25, -0.35, 0.03, 0.3],
				[0.25, -0.35, 0.03, 0.3],
				[0, -0.08, 0.62, 0.03],
				[-0.2, 0.05, 0.03, 0.2],
				[0.2, 0.05, 0.03, 0.2],
				[0, 0.22, 0.6, 0.03],
				[0.55, 0, 0.2, 0.02],
				[0.55, 0.1, 0.2, 0.02],
				[0.55, 0.2, 0.14, 0.02],
				[-0.55, -0.2, 0.2, 0.02],
				[-0.55, -0.1, 0.2, 0.02]
			])
				b.box(w, h, 0.02, '#cfe9f5', x, y - h / 2, 0.06);
		});
		frame(b, 0.85, 2.25, 0.04, 0, 0.75, 0.95, '#e6cf9c', () => portrait(b, '#6b4630', ink.orange));
	});
	// A clock on a post
	b.at(-4.6, 0, -3.2, 0.785, () => {
		b.cyl(0.06, 0.09, 2.5, ink.wood, 0, 0, 0, 8);
		b.cyl(0.32, 0.32, 0.14, ink.woodTop, 0, 2.7, 0, 18, [quarter, 0, 0]);
		b.cyl(0.26, 0.26, 0.17, ink.paper, 0, 2.685, 0, 18, [quarter, 0, 0]);
		b.box(0.025, 0.18, 0.2, ink.dark, 0, 2.75, 0);
		b.box(0.13, 0.025, 0.2, ink.dark, 0.05, 2.75, 0);
	});
	desk(b, wx + 0.48, 0.55, quarter, 2.6, () => {
		// Plans, a screen and pots of brushes
		b.box(0.8, 0.012, 0.5, '#dbe9ee', -0.2, 0, 0.1, [0, 0.1, 0]);
		for (let i = 0; i < 4; i++)
			b.box(0.5, 0.004, 0.012, ink.steelLight, -0.2, 0.013, -0.04 + i * 0.09, [0, 0.1, 0]);
		b.box(0.62, 0.42, 0.04, ink.dark, 0.7, 0.13, -0.15, [-0.15, -0.2, 0]);
		glow.at(wx + 0.48, FLOOR + 0.74, 0.55, quarter, () =>
			glow.box(0.54, 0.34, 0.03, '#4fc3dd', 0.7, 0.17, -0.125, [-0.15, -0.2, 0])
		);
		b.box(0.2, 0.13, 0.14, ink.steel, 0.7, 0, -0.18);
		b.cyl(0.07, 0.06, 0.16, ink.red, -0.8, 0, -0.25, 8);
		for (let i = 0; i < 4; i++)
			b.box(0.018, 0.22, 0.018, ink.gold, -0.84 + i * 0.025, 0.12, -0.25, [0, 0, 0.3 - i * 0.2]);
		for (let i = 0; i < 4; i++)
			b.cyl(0.03, 0.03, 0.6, ink.paper, -1.12 + i * 0.065, 0, 0.05, 7, [quarter, 0, 0]);
	});

	// Battle Review: two monkeys play out a turn on a card table
	const [ax, az] = [-1.9, -1.05];
	bench(b, ax, az, 0, 2, 1.15, () => {
		b.box(0.92, 0.02, 1, '#2c7da3', -0.48, 0, 0);
		b.box(0.92, 0.02, 1, '#b8434a', 0.48, 0, 0);
		b.cyl(0.17, 0.17, 0.025, ink.paper, 0, 0, 0, 14);
		for (const s of [-1, 1]) {
			for (let i = 0; i < 4; i++) {
				b.box(0.15, 0.015, 0.21, ink.paper, s * 0.76, 0.02, -0.36 + i * 0.24);
				b.box(
					0.1,
					0.012,
					0.09,
					[ink.gold, ink.leafLight, ink.orange, ink.steelLight][i],
					s * 0.76,
					0.026,
					-0.39 + i * 0.24
				);
			}
			b.box(0.24, 0.02, 0.33, ink.paper, s * 0.36, 0.02, 0);
			for (let i = 0; i < 5; i++)
				b.box(0.16, 0.014, 0.22, ink.navy, s * 0.5, 0.02 + i * 0.015, 0.36);
			for (let i = 0; i < 3; i++)
				b.cyl(0.035, 0.035, 0.02, ink.gold, s * (0.3 + i * 0.09), 0.02, -0.38, 8);
			// The fighters
			b.cyl(0.05, 0.12, 0.2, s < 0 ? ink.navy : ink.red, s * 0.36, 0.04, 0, 8);
			b.ball(0.085, s < 0 ? ink.navy : ink.red, s * 0.36, 0.3, 0, 1);
			for (const e of [-1, 1]) b.cyl(0, 0.03, 0.09, ink.gold, s * 0.36 + e * 0.05, 0.35, 0, 5);
		}
	});

	// TUP Calculator: coins that grow year by year, beside a giant calculator
	b.at(3.75, FLOOR, -2.85, -0.25, () => {
		slab(b, 1.35, 0.32, 0.8, 0, 0, 0, ink.wood);
		b.box(1.15, 1.7, 0.26, ink.navy, 0, 0.32, 0, [-0.12, 0, 0]);
		b.box(1.0, 0.46, 0.05, ink.dark, 0, 1.45, 0.06, [-0.12, 0, 0]);
		for (let r = 0; r < 4; r++)
			for (let c = 0; c < 4; c++)
				b.box(
					0.19,
					0.17,
					0.07,
					c === 3 ? ink.orange : r === 0 ? ink.steelLight : ink.paper,
					-0.36 + c * 0.24,
					0.46 + r * 0.235,
					0.21 - r * 0.028,
					[-0.12, 0, 0]
				);
	});
	glow.at(3.75, FLOOR, -2.85, -0.25, () => {
		glow.box(0.9, 0.36, 0.05, '#a9ecb4', 0, 1.5, 0.075, [-0.12, 0, 0]);
	});
	bench(
		b,
		2.45,
		-1.65,
		0,
		2.2,
		0.75,
		() => {
			for (let i = 0; i < 5; i++)
				for (let k = 0; k <= i * 1.7; k++)
					b.cyl(
						0.14,
						0.14,
						0.055,
						k % 2 ? ink.gold : '#d99e2b',
						-0.8 + i * 0.36,
						k * 0.062,
						-0.1,
						12
					);
			for (let i = 0; i < 7; i++)
				b.cyl(
					0.1,
					0.1,
					0.03,
					ink.gold,
					-0.85 + ((i * 37) % 17) * 0.09,
					0,
					0.24 + (i % 2) * 0.07,
					9
				);
			b.box(0.36, 0.05, 0.26, ink.red, 0.85, 0, 0.18, [0, 0.3, 0]);
			b.box(0.3, 0.012, 0.22, ink.paper, 0.85, 0.05, 0.18, [0, 0.3, 0]);
		},
		0.62
	);

	// Two big benches at the front
	bench(b, -2.55, 2.1, 0, 2.7, 1, () => {
		tools.board(b, 0.1, 0, 0.95, 0.42, 0.06);
		tools.plane(b, 0.2, 0.02, 0.1);
		tools.vise(b, 1.12, 0.3);
		tools.drill(b, -0.95, -0.2, 0.5);
		tools.chisel(b, -0.55, 0.3, -0.3);
		tools.board(b, -0.85, 0.25, 0.4, 0.2, 0.7);
		tools.saw(b, 0.7, -0.33, 0.1);
		b.box(0.2, 0.03, 0.14, ink.steel, 0.7, 0, 0.3);
		shavings(b, 0.35, 0, 0.3, 0.3, 14);
	});
	shavings(b, -2.4, FLOOR, 2.7, 0.8, 30);
	shavings(b, -1.6, FLOOR, 1.2, 0.5, 14);

	// The next build: a treehouse frame
	const [hx, hz] = [1.35, 2.05];
	slab(b, 2, 0.12, 1.7, hx, FLOOR, hz, ink.wood);
	for (const x of [-0.85, 0, 0.85])
		for (const z of [-0.7, 0.7]) {
			b.box(0.1, 1.05, 0.1, ink.woodLight, hx + x, FLOOR + 0.12, hz + z);
			b.box(0.09, 0.09, 1.0, ink.woodLight, hx + x, FLOOR + 1.4, hz + z / 2, [
				z > 0 ? 0.72 : -0.72,
				0,
				0
			]);
		}
	for (const z of [-0.7, 0.7]) b.box(1.9, 0.1, 0.1, ink.woodLight, hx, FLOOR + 1.12, hz + z);
	b.box(1.3, 0.1, 0.1, ink.woodLight, hx - 0.3, FLOOR + 1.72, hz);
	for (let i = 0; i < 4; i++)
		b.box(
			0.8,
			0.2,
			0.05,
			i % 2 ? ink.woodTop : ink.woodLight,
			hx - 0.42,
			FLOOR + 0.12 + i * 0.22,
			hz - 0.72
		);
	for (let i = 0; i < 3; i++)
		b.box(
			0.05,
			0.2,
			1.3,
			i % 2 ? ink.woodTop : ink.woodLight,
			hx - 0.88,
			FLOOR + 0.12 + i * 0.22,
			hz
		);

	// Odds and ends
	barrel(b, 4.45, 3.4);
	barrel(b, 3.8, 3.55);
	crate(b, 4.4, -1.2, 0.6);
	crate(b, 4.4, -1.2, 0.42, 0.79, 0.4);
	tools.bucket(b, -1.75, 3.45, FLOOR);
	for (const [x, z, r, y] of [
		[-0.35, -0.02, 0.15, 0],
		[-0.3, 0.3, 0.1, 0],
		[-0.3, 0.12, 0.28, 0.07]
	])
		b.at(4.35 + z, FLOOR + y, 2.1 - x, quarter + r * 0.4, () =>
			slab(b, 1.5, 0.07, 0.27, 0, 0, 0, ink.woodTop)
		);
	// Boards waiting beside the desk
	for (let i = 0; i < 5; i++)
		b.box(
			0.05,
			2 + (i % 3) * 0.2,
			0.13,
			i % 2 ? ink.woodTop : ink.woodLight,
			-0.95 + (i % 2) * 0.05,
			FLOOR,
			wz + 0.05 + i * 0.15,
			[0, 0, 0.06]
		);
	b.at(3.35, FLOOR, 3.3, 0.6, () => {
		b.box(0.55, 0.26, 0.28, ink.red, 0, 0, 0);
		b.box(0.5, 0.03, 0.04, ink.dark, 0, 0.38, 0);
		for (const s of [-1, 1]) b.box(0.04, 0.14, 0.04, ink.dark, s * 0.22, 0.26, 0);
		b.box(0.1, 0.06, 0.02, ink.gold, 0, 0.16, 0.15);
	});
	potted(b, 1, FLOOR, -3.3, 0.7);
	potted(b, -4.45, FLOOR, -1.0, 0.8, ink.steelLight);

	// Lanterns on poles, and strings of lights along the back
	const [px, pz] = [HALF_W + 0.35, HALF_D + 0.35];
	lampPost(b, glow, px, pz, Math.PI * 1.25);
	lampPost(b, glow, -px, pz, 2.36, 3.3);
	lampPost(b, glow, px, -pz, -0.79, 3.3);
	b.cyl(0.05, 0.08, 3.4, ink.bamboo, -px, 0, -pz, 7);
	garland(b, glow, [-px, 3.35, -pz], [px, 3.25, -pz], 0.55, 17);
	garland(b, glow, [-px, 3.35, -pz], [-px, 3.25, pz], 0.5, 15);
	// The forge and its chimney
	b.box(1.1, 0.8, 0.9, ink.stoneDark, -2.9, 0, -6.1);
	b.box(1.2, 0.1, 1, ink.stone, -2.9, 0.8, -6.1);
	b.cyl(0.24, 0.42, 1.7, ink.stoneDark, -2.9, 0.9, -6.15, 6);
	b.cyl(0.32, 0.32, 0.14, ink.stone, -2.9, 2.6, -6.15, 6);
	glow.box(0.5, 0.36, 0.04, '#ff9a3d', -2.9, 0.22, -5.64);
	glow.box(0.04, 0.36, 0.42, '#ff9a3d', -2.34, 0.22, -6.1);

	const y = FLOOR;
	const player = new Monkey(crew, { fur: '#5e3d2a', bib: ink.navy, top: '#3f9ac0' });
	const judge = new Monkey(crew, { fur: '#8c5230', top: '#b8434a', glasses: true });
	const counter = new Monkey(crew, { fur: '#3f3a3a', face: '#eba578', top: ink.leaf });
	const planer = new Monkey(crew, { fur: '#7a4a2c', bib: ink.navy, top: ink.red, cap: ink.navy });
	const carver = new Monkey(crew, { fur: '#4a3226', top: ink.orange, cap: ink.red });
	const drafter = new Monkey(crew, { fur: '#a2673a', top: ink.orange, cap: ink.navy });
	const hammerer = new Monkey(crew, {
		fur: '#c07a3a',
		face: '#ffc79c',
		top: ink.steelLight,
		cap: ink.gold,
		hard: true
	});
	const fetcher = new Monkey(crew, { fur: '#6b4630', bib: ink.navy, top: ink.paper });
	const framer = new Monkey(crew, { fur: '#4a3226', top: ink.red, cap: ink.gold, hard: true });
	const snacker = new Monkey(crew, { fur: '#9a6a3e' });
	snacker.place(4.4, y + 1.03, -1.2, 0.5).sit(0.2);
	snacker.snack();

	const battleSpot = new Spot(crew, {
		name: 'battle table',
		at: [ax - 0.5, y, az + 0.98],
		facing: Math.PI,
		door: 'battle',
		ask: 'byBattle',
		next: ['judging the battle'],
		fills: 'play',
		act(who, t) {
			const think = Math.sin(t * 0.9);
			who.work(1, -1.1 + Math.max(0, think) * -0.2, -0.4);
			who.work(0, -0.3, -2, 0.25);
			who.body.rotation.x = 0.14;
			who.head.rotation.set(0.2, think * 0.14, 0);
		}
	});

	const card = new Tool(crew, 'hand', [ax + 0.1, y + 0.82, az + 0.36], [quarter, 0, 0.3]);
	crew.hang('box', card.node, ink.paper, [0.16, 0.22, 0.02], [0, -0.05, 0.05]);
	const judgeSpot = new Spot(crew, {
		name: 'judging the battle',
		at: [ax + 1.45, y, az],
		facing: -quarter,
		door: 'judge',
		ask: 'byJudge',
		next: ['battle table'],
		fills: 'play',
		tool: card,
		settle: (who) => who.look(0, 0, 0.4),
		act(who, t) {
			who.work(1, -1.2, -0.6 + Math.sin(t * 1.3) * 0.1);
			who.work(0, -0.6, -0.9);
			who.head.rotation.set(0.15, Math.sin(t * 0.7) * 0.2, 0);
		}
	});

	const coin = new Tool(crew, 'hand', [2.95, y + 0.76, -1.42]);
	crew.hang('disc', coin.node, ink.gold, [0.13, 0.05, 0.13], [0, -0.08, 0]);
	const coinSpot = new Spot(crew, {
		name: 'counting coins',
		at: [2.75, y, -0.88],
		facing: Math.PI,
		door: 'coins',
		ask: 'byCoins',
		next: ['picking a banana'],
		mime: 'big',
		fills: 'learn',
		tool: coin,
		act(who, t) {
			const c = (t * 0.45) % 1;
			const lift = Math.sin(c * Math.PI);
			who.work(1, -1.05 - lift * 0.5, -0.4 + lift * 0.16);
			who.work(0, -0.9, -0.5);
			who.head.rotation.x = 0.13 - lift * 0.14;
		}
	});

	const plane = new Tool(crew, 'hand', [-2.85, y + 0.85, 1.8], [0, quarter, 0]);
	crew.hang('box', plane.node, ink.steel, [0.16, 0.08, 0.32], [0, -0.06, 0.04]);
	const planingSpot = new Spot(crew, {
		name: 'planing',
		at: [-2.45, y, 1.18],
		facing: 0,
		door: 'planing',
		ask: 'byPlaning',
		next: ['hammering', 'carving'],
		fills: 'make',
		tool: plane,
		settle: careful,
		act(who, t) {
			const push = Math.sin(t * 2.6);
			who.body.rotation.x = 0.3 + push * 0.05;
			who.work(1, -1.15 - push * 0.11, -0.25 + push * 0.11);
			who.work(0, -1.05 - push * 0.11, -0.35 + push * 0.11);
			who.head.rotation.x = 0.1;
		}
	});

	const chisel = new Tool(crew, 'hand', [-3.8, y + 0.79, 2.15]);
	crew.hang('box', chisel.node, ink.steelLight, [0.04, 0.05, 0.3], [0, -0.03, 0.16]);
	const carvingSpot = new Spot(crew, {
		name: 'carving',
		at: [-3.3, y, 3.0],
		facing: Math.PI,
		door: 'carving',
		ask: 'byCarving',
		next: ['mixing paint'],
		fills: 'make',
		tail: [0.4, 1.1, 1.7],
		tool: chisel,
		settle: careful,
		act(who, t) {
			const chip = Math.max(0, Math.sin(t * 5)) * 0.1;
			who.body.rotation.x = 0.24;
			who.work(1, -1.1 - chip, -0.5);
			who.work(0, -1.05, -0.45);
			who.head.rotation.set(0.15, Math.sin(t * 0.5) * 0.17, 0);
		}
	});

	const pencil = new Tool(crew, 'hand', [-3.95, y + 0.81, 0.25], [quarter, 0, 0]);
	crew.hang('box', pencil.node, ink.gold, [0.025, 0.2, 0.025], [0, -0.05, 0.04]);
	const drawingSpot = new Spot(crew, {
		name: 'drawing desk',
		at: [-3.5, y, 0.35],
		facing: -quarter,
		door: 'drawing',
		ask: 'byDrawing',
		next: ['planing', 'hammering'],
		mime: 'build',
		fills: 'learn',
		tail: [0, -1.3, 0.6],
		tool: pencil,
		settle: careful,
		act(who, t) {
			who.body.rotation.x = 0.16;
			who.work(1, -1.05 + Math.sin(t * 3) * 0.033, -0.4, Math.sin(t * 1.4) * 0.12);
			who.work(0, -0.95, -0.4);
			who.head.rotation.x = 0.18 + Math.max(0, Math.sin(t * 0.6)) * -0.2;
		}
	});

	const hammer = new Tool(crew, 'hand', [hx + 0.65, y + 0.27, hz + 0.05]);
	crew.hang('box', hammer.node, ink.woodDark, [0.05, 0.05, 0.46], [0, 0, 0.18]);
	crew.hang('box', hammer.node, ink.steel, [0.1, 0.24, 0.12], [0, 0, 0.4]);
	const hammeringSpot = new Spot(crew, {
		name: 'hammering',
		at: [hx + 1.4, y, hz - 0.35],
		facing: -quarter,
		door: 'hammering',
		ask: 'byHammering',
		next: ['sorting the toolbox'],
		fills: 'make',
		tool: hammer,
		act(who, t) {
			const beat = (t * 1.5) % 1;
			const swing = beat < 0.7 ? beat / 0.7 : 1 - (beat - 0.7) / 0.3;
			who.work(1, -0.85 - swing * 0.95, -0.5 - swing * 0.35, swing * 0.4);
			who.work(0, -1.15, -0.25);
			// Lays its ears back at each blow
			who.look(swing * 0.4, 0, swing * 0.9 - 0.6);
		}
	});

	const box = new Tool(crew, 'hand', [2.62, y + 0.355, -2.85]);
	toolbox(crew, box.node);
	const mallet = new Tool(crew, 'hand', [hx + 0.3, y + 0.17, hz + 0.45]);
	crew.hang('box', mallet.node, ink.woodDark, [0.05, 0.05, 0.36], [0, 0, 0.13]);
	crew.hang('box', mallet.node, ink.woodTop, [0.13, 0.22, 0.13], [0, 0, 0.31]);
	const framingSpot = new Spot(crew, {
		name: 'framing the house',
		at: [hx, y, hz + 1.21],
		facing: Math.PI,
		door: 'framing',
		ask: 'byHammering',
		next: ['hammering', 'planing'],
		fills: 'make',
		tail: [0.2, -2, -1.4],
		tool: mallet,
		act(who, t) {
			// Holds the post and taps it straight, then looks along it
			const look = spell(t, 7, 2.4);
			const tap = Math.abs(Math.sin(t * 3.4)) * (1 - look);
			who.work(1, -0.8 - tap * 0.45, -0.5 - tap * 0.2, tap * 0.2);
			who.grab(0, -0.12, 0.2, 0.46);
			who.head.rotation.set(0.12 - look * 0.32, 0, look * 0.16);
			who.look(0, 0, look * 0.6);
		}
	});

	const pegSpot = new Spot(crew, {
		name: 'fetching tools',
		at: [2, y, -2.72],
		facing: Math.PI,
		door: 'pegs',
		ask: 'byPegs',
		next: ['hammering', 'drilling'],
		mime: 'build',
		fills: 'learn',
		tail: [0.2, -1.9, -1.2],
		tool: box,
		act(who, t) {
			who.grab(1, 0.42, 0.01, 0.1, [0.3, -0.2, -1]);
			who.level(1);
			// The other hand goes from one tool to the next, and now and then puts one in the box
			const along = Math.sin(t * 0.5);
			const down = spell(t, 9, 1.4, 0.9);
			who.grab(0, -0.1 + along * 0.24 + down * 0.3, 0.52 - down * 0.4, 0.5 - down * 0.12);
			who.head.rotation.set(down * 0.4 - 0.22, along * -0.25 - down * 0.2, 0);
			who.look(0, 0, 0.4);
		}
	});

	const drillSpot = new Spot(crew, {
		name: 'drilling',
		at: [-3.2, y, -2.38],
		facing: Math.PI,
		door: 'drill',
		ask: 'byDrill',
		next: ['planing', 'mixing paint'],
		fills: 'make',
		tail: [0, -1.4, 0.1],
		settle: careful,
		act(who, t) {
			// Pulls the lever down, lets it up again and has a look
			const pull = spell(t, 6, 2.6, 1.2);
			who.body.rotation.x = 0.1 + pull * 0.12;
			who.grab(1, 0.16, 0.4 - pull * 0.24, 0.48);
			who.grab(0, -0.2, 0.18, 0.46);
			who.head.rotation.set(0.12 + pull * 0.1, 0, Math.sin(t * 0.7) * 0.08 * (1 - pull));
		}
	});

	const brush = new Tool(crew, 'hand', [-1.62, y + 0.79, -2.95], [quarter, 0, 0.6]);
	crew.hang('box', brush.node, ink.woodLight, [0.03, 0.34, 0.03], [0, -0.1, 0.05]);
	crew.hang('box', brush.node, ink.orange, [0.06, 0.09, 0.035], [0, -0.3, 0.05]);
	const paintSpot = new Spot(crew, {
		name: 'mixing paint',
		at: [-1.35, y, -2.4],
		facing: Math.PI,
		door: 'paint',
		ask: 'byPaint',
		next: ['drawing desk'],
		mime: 'build',
		fills: 'play',
		tail: [0.2, 0.9, 1.6],
		tool: brush,
		act(who, t) {
			who.grab(1, 0.05 + Math.sin(t * 3) * 0.05, 0.36, 0.44 + Math.cos(t * 3) * 0.05);
			who.level(1);
			who.grab(0, -0.22, 0.14, 0.44);
			who.head.rotation.set(0.22, Math.sin(t * 0.6) * 0.1, 0);
		}
	});

	const wrench = new Tool(crew, 'hand', [2.95, y + 0.03, 3.2], [quarter, 0, 0.8]);
	crew.hang('box', wrench.node, ink.steelLight, [0.05, 0.3, 0.03], [0, 0.02, 0.05]);
	crew.hang('box', wrench.node, ink.steelLight, [0.12, 0.08, 0.035], [0, 0.18, 0.05]);
	const boxSpot = new Spot(crew, {
		name: 'sorting the toolbox',
		at: [3.4, y, 2.68],
		facing: 0,
		door: 'toolbox',
		ask: 'besideBoards',
		swivel: 1.4,
		next: ['hammering', 'fetching tools'],
		mime: 'build',
		fills: 'play',
		tail: [0.4, -1.3, -0.8],
		tool: wrench,
		settle: (who) => who.squat(),
		act(who, t) {
			// Holds it up to the light, and lowers it into the box again
			const up = spell(t, 8, 4);
			who.grab(1, 0.2, 0.02 + up * 0.32, 0.5);
			who.level(1);
			wrench.node.rotation.y = Math.sin(t * 0.9) * 0.6 * up;
			who.head.rotation.set(0.25 - up * 0.32, -0.1 * up, 0);
			who.look(0, 0, up * 0.6);
		}
	});
	life
		.add(player, battleSpot, [judgeSpot, coinSpot])
		.add(judge, judgeSpot, [battleSpot, drawingSpot])
		.add(counter, coinSpot, [pegSpot, battleSpot])
		.add(planer, planingSpot, [hammeringSpot, drillSpot])
		.add(carver, carvingSpot, [planingSpot, paintSpot])
		.add(drafter, drawingSpot, [paintSpot, carvingSpot])
		.add(hammerer, hammeringSpot, [boxSpot, drillSpot])
		.add(fetcher, pegSpot, [boxSpot, hammeringSpot])
		.add(framer, framingSpot, [hammeringSpot, planingSpot]);

	const smoke = [0, 1, 2, 3].map(() => crew.loose('ball', '#9fd0dc'));

	return (t: number, lit: number) => {
		const bite = Math.sin(t * 1.1) * 0.5 + 0.5;
		snacker.eat(bite);
		snacker.look(chew(bite, t), 0, bite * 0.7);
		snacker.reach(0, 0.3, -2.2);
		snacker.knees[0].rotation.x = KNEES_OUT + Math.sin(t * 2) * 0.17;

		smoke.forEach((s, i) => {
			const k = (t * 0.16 + i / 4) % 1;
			s.position.set(-2.9 + Math.sin(k * 5 + i) * 0.25 + k * 0.5, 2.9 + k * 2.4, -6.15);
			s.scale.setScalar(Math.sin(k * Math.PI) * 0.36 * lit + 0.001);
		});
	};
}

/** The monkeys around the platform. */
function outdoors(crew: Troop, life: Life) {
	const outside = new Monkey(crew, { fur: '#c07a3a', face: '#ffc79c', mane: ink.orange });
	const grassSpot = new Spot(crew, {
		name: 'reading in the grass',
		at: [-0.8, 0, 6.5],
		facing: 0.7,
		door: 'grass',
		ask: 'byGrass',
		swivel: 1.4,
		next: ['sitting on the logs', 'battle table'],
		mime: 'read',
		fills: 'rest',
		tail: [0, -0.7, 0.4],
		tool: bookTool(crew, ink.navy, -1.5, 0.04, 6.35),
		settle(who) {
			who.squat().holdBook();
		},
		act(who, t) {
			who.head.rotation.y = Math.sin(t * 0.7) * 0.17;
		}
	});
	const logs = new Spot(crew, {
		name: 'sitting on the logs',
		at: [-3.6, 0, 6.12],
		facing: 0.2,
		door: 'logs',
		next: ['picking a banana', 'reading in the grass'],
		fills: 'rest',
		tail: [0, -1.4, 1.2],
		settle(who) {
			who.sit(0.78);
		},
		act(who, t) {
			// Swings its legs and looks out over the clouds
			for (const s of [0, 1] as const)
				who.knees[s].rotation.x = KNEES_OUT + Math.sin(t * 1.7 + s * 2.6) * 0.2;
			who.head.rotation.set(-0.08, Math.sin(t * 0.35) * 0.45, 0);
			who.look(0, 0, 0.3);
		}
	});
	// On top of the others, close to where someone reaches over the side
	const bananas = [0, 1].map(
		(i) =>
			new Item(crew, 'banana', {
				at: [2.26, 0.8, 6.62 - i * 0.22],
				turn: [-Math.PI / 2, 0, 0.3]
			})
	);
	const cartSpot = new Spot(crew, {
		name: 'picking a banana',
		// Far enough from the cart to swing the arms
		at: [1.22, 0, 6.45],
		facing: Math.PI / 2,
		door: 'cart',
		ask: 'byCart',
		next: ['reading in the grass', 'sitting on the logs'],
		mime: 'eat',
		fills: 'play',
		store: bananas,
		tail: [0.2, -1, 1.4],
		rim: true,
		act(who, t, out) {
			// Leans over and feels which one is ripe, now here and now there
			const to = Math.sin(t * 0.7);
			const press = Math.max(0, Math.sin(t * 2.1)) * 0.06;
			who.body.rotation.x = 0.06 + out * 0.2;
			const reach = (side: 0 | 1, x: number, y: number, z: number) =>
				who.grab(
					side,
					(side ? 0.26 : -0.26) * (1 - out) + x * out,
					// In an arc, up over the side and then down
					0.42 + (y - 0.42) * out + out * (1 - out) * 0.5,
					0.36 + (z - 0.36) * out,
					[side ? 0.5 : -0.5, 1, 0]
				);
			reach(0, -0.07 + to * 0.11, 0.69 - press, 0.8);
			// The other hand lies on the side of the cart
			reach(1, 0.3, 0.62, 0.57);
			who.head.rotation.set(0.12 + out * 0.08, to * -0.2, 0);
			who.look(press * 3, 0, 0.5);
		}
	});
	life.add(outside, grassSpot, [logs, cartSpot]);
	// On the deck in the big tree
	const lookout = new Monkey(crew, { fur: '#4a3226' });
	lookout.place(deck.x, deck.y, deck.z, 0.7).sit(0.1);
	lookout.snack();
	lookout.reach(0, 0.5, -2.5);
	// Swinging on a vine from the tree's longest bough
	const swing = new Object3D();
	swing.position.copy(swingFrom);
	crew.node.add(swing);
	const swinger = new Monkey(crew, { fur: '#a2673a' });
	swing.add(swinger.root);
	swinger.aloft();
	// The vine runs through the hand, straight up to the bough, and a bit further down.
	const VINE = 1.05;
	const vine = swinger.joint(swinger.root);
	const reach = (VINE + 0.2) / swinger.size / 2;
	swinger.hang(
		'limb',
		vine,
		ink.leaf,
		[0.04, reach, 0.04],
		[0, VINE / swinger.size - reach / 2, 0]
	);
	swinger.look(0.9, 0, 0.7);

	return (t: number) => {
		const bite = Math.sin(t * 0.9) * 0.5 + 0.5;
		lookout.eat(bite);
		lookout.look(chew(bite, t), 0, 0.8);
		lookout.head.rotation.y = Math.sin(t * 0.5) * 0.4 * (1 - bite);
		for (const s of [0, 1] as const) lookout.ankles[s].rotation.x = Math.sin(t * 2 + s * 3) * 0.14;
		swing.rotation.set(Math.sin(t * 1.5) * 0.42, 0.7, 0, 'YXZ');
		// The body trails a little behind the vine
		swinger.dangle(1, VINE, -0.28 + Math.sin(t * 1.5 - 0.7) * 0.16, vine);
		swinger.reach(0, -0.4 + Math.sin(t * 1.5) * 0.33, -0.3, -0.5);
		swinger.hips[0].rotation.x = Math.sin(t * 1.5 + 0.5) * 0.4;
		swinger.hips[1].rotation.x = Math.sin(t * 1.5 + 0.9) * 0.28 - 0.3;
		swinger.knees[0].rotation.x = swinger.knees[1].rotation.x = 0.7;
	};
}

/** Where monkeys can walk. */
const trail: Trail = {
	points: {
		westGate: [-5, -2.05],
		westRoom: [-3.9, -2.05],
		northRoom: [0.4, -2.2],
		northGate: [0.45, -4],
		middle: [0.35, 0.35],
		eastRoom: [3.2, 0.4],
		eastGate: [5, 0.4],
		between: [-0.45, 1.2],
		southRoom: [-0.45, 3],
		southGate: [-0.5, 4],
		besideBucket: [-1.75, 2.91],
		besideBoards: [3.68, 1.54],
		besideHouse: [0.15, 3.26],
		bridgeOut: [7.5, 0.4],
		bridgeBack: [7, 4.9],
		east: [6.6, 0.1],
		outSouthEast: [3.4, 5.05],
		south: [-0.5, 5.1],
		outSouthWest: [-6.05, 4.95],
		outWest: [-6.05, 3.4],
		west: [-6.05, -2.05],
		outNorthWest: [-6.05, -4.95],
		north: [0.45, -4.95],
		outNorthEast: [5.6, -4.75],
		outEast: [6.4, -3],
		// Where the spots are entered
		battle: [-2.4, -0.07],
		judge: [-0.45, -1.05],
		coins: [2.75, -0.88],
		planing: [-2.45, 1.18],
		carving: [-3.3, 3],
		drawing: [-3.5, 0.35],
		hammering: [2.75, 1.7],
		framing: [1.35, 3.26],
		pegs: [2, -2.72],
		drill: [-3.2, -2.38],
		paint: [-1.35, -2.4],
		toolbox: [3.4, 2.68],
		grass: [-0.8, 6.5],
		logs: [-3.6, 5.2],
		cart: [1.22, 6.45],
		// Where someone stands who asks for one
		byBattle: [-3.3, -0.97],
		byJudge: [-0.25, -2.15],
		byCoins: [1.5, -0.95],
		byPlaning: [-3.42, 1.3],
		byCarving: [-2.2, 3.1],
		byDrawing: [-3.5, -0.85],
		byHammering: [2.55, 3.24],
		byPegs: [0.95, -2.25],
		byDrill: [-4.34, -2.55],
		byPaint: [-0.2, -2.72],
		byGrass: [0, 7.3],
		byCart: [1.55, 7.65]
	},
	ways: [
		['westGate', 'westRoom', 'northRoom', 'judge', 'middle', 'eastRoom', 'eastGate', 'east'],
		['northRoom', 'northGate', 'north'],
		['eastRoom', 'hammering'],
		['middle', 'between', 'southRoom', 'southGate', 'south', 'grass'],
		['southRoom', 'besideBucket', 'byCarving', 'carving'],
		['eastRoom', 'besideBoards', 'toolbox'],
		['east', 'bridgeOut'],
		['bridgeBack', 'outSouthEast', 'south', 'logs', 'outSouthWest', 'outWest', 'west'],
		['west', 'outNorthWest', 'north', 'outNorthEast', 'outEast', 'east'],
		['west', 'westGate'],
		['south', 'cart', 'grass', 'byGrass', 'cart', 'byCart', 'byGrass', 'south'],
		// Within the room
		['northRoom', 'byPegs', 'pegs'],
		['middle', 'byPegs'],
		['northRoom', 'byJudge', 'byPaint', 'northRoom', 'middle', 'battle'],
		['judge', 'byJudge', 'paint', 'drill', 'byDrill', 'westRoom', 'drill', 'byBattle', 'westRoom'],
		['byDrill', 'westGate'],
		['byBattle', 'byDrawing', 'drawing', 'byPlaning', 'planing', 'battle', 'drawing', 'planing'],
		['westRoom', 'byDrawing'],
		['battle', 'byPlaning'],
		['toolbox', 'byHammering', 'framing', 'besideHouse', 'southRoom'],
		['besideHouse', 'southGate'],
		['besideBoards', 'hammering', 'toolbox'],
		['eastRoom', 'coins', 'byCoins', 'middle'],
		['judge', 'byCoins', 'eastRoom'],
		['between', 'judge'],
		['coins', 'eastGate', 'hammering']
	]
};

export const workshop: Island = {
	id: 'workshop',
	name: 'Workshop',
	paint: ink.woodDark,
	at,
	signs: [
		[0, 8.1, 0],
		[9.25, -4.2, Math.PI / 2 + 0.28],
		[-9.4, 0, -Math.PI / 2],
		[0, -8.1, Math.PI]
	],
	pools: [
		[4.9, 3.9, 4],
		[-4.9, 3.9, 4],
		[0.2, -0.6, 7]
	],
	benches: {
		'battle-review': {
			label: [-2.2, 2.7, -1.2],
			look: [-1.9, 1.1, -1.05],
			spots: ['battle table', 'judging the battle']
		},
		'tup-calculator': { label: [2.7, 2.9, -2], look: [2.9, 1.2, -2], spots: ['counting coins'] }
	},
	trail,
	land: ({ land, glow }) => landscape(land, glow),
	furnish({ room, glow }, crew) {
		const life = new Life(crew, at, trail, 5);
		const acts = [furnish({ b: room, glow }, crew, life), outdoors(crew, life)];
		return (t, lit) => acts.forEach((act) => act(t, lit));
	}
};
