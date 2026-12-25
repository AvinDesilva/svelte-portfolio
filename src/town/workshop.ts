import { FLOOR, HALF_D, HALF_W, WALL, shell, slidingRoof, type Rooms } from './building';
import {
	barrel,
	bench,
	clutter,
	crate,
	cupboard,
	desk,
	frame,
	lantern,
	portrait,
	shavings,
	slab,
	tools
} from './furniture';
import type { Materials } from './index';
import { ink } from './kit';
import { WORKSHOP } from './land';
import type { Crowd } from './people';
import { potted } from './plants';

/** Where each project's bench stands, for its label. */
export const benches: Record<string, [number, number, number]> = {
	'battle-review': [WORKSHOP.x - 2.2, 2.7, WORKSHOP.z - 1.2],
	'tup-calculator': [WORKSHOP.x + 2.7, 2.9, WORKSHOP.z - 2]
};

export function workshop(rooms: Rooms, crowd: Crowd, m: Materials) {
	const { b, glow, back, left } = rooms;
	shell(rooms, {
		floor: ['#a88a68', '#9a7c5c', '#b39674', '#a08262'],
		trim: ink.woodTop,
		door: ['x', 1.5]
	});
	const wz = -HALF_D + 0.1;
	const wx = -HALF_W + 0.1;
	const quarter = Math.PI / 2;

	// Back wall: desk, tools on a board, shelves and a tall cupboard
	cupboard(back, -4.2, wz + 0.3, 0, 1.2, 2.6);
	desk(b, -2.2, wz + 0.45, 0, 2.5, () => {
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
	back.box(1.75, 1.05, 0.07, ink.woodTop, -2.45, 1.85, wz + 0.03);
	back.box(1.62, 0.92, 0.06, ink.dark, -2.45, 1.915, wz + 0.05);
	[0.3, 0.55, 0.42, 0.72, 0.22, 0.6, 0.5].forEach((h, i) =>
		glow.box(
			0.14,
			h,
			0.03,
			h > 0.48 ? '#7fe0a0' : h > 0.35 ? '#ffd766' : '#ff8d7a',
			-3.1 + i * 0.215,
			1.98,
			wz + 0.095
		)
	);
	back.box(2.1, 1.2, 0.05, ink.woodLight, 0.35, 1.8, wz + 0.03);
	back.box(2.2, 0.07, 0.08, ink.woodDark, 0.35, 2.97, wz + 0.04);
	for (let i = 0; i < 7; i++) {
		const x = -0.52 + i * 0.29;
		const y = 2.72;
		back.cyl(0.015, 0.015, 0.07, ink.dark, x, y + 0.03, wz + 0.08, 5, [quarter, 0, 0]);
		if (i === 0 || i === 4) {
			back.box(0.045, 0.42, 0.04, ink.woodTop, x, y - 0.4, wz + 0.09);
			back.box(0.21, 0.1, 0.07, ink.steel, x, y - 0.03, wz + 0.09);
		} else if (i === 1 || i === 5) {
			back.box(0.06, 0.3, 0.02, ink.steelLight, x, y - 0.55, wz + 0.08);
			back.cyl(0.035, 0.03, 0.18, i === 1 ? ink.orange : ink.red, x, y - 0.25, wz + 0.09, 7);
		} else if (i === 2) {
			back.box(0.16, 0.6, 0.02, ink.steelLight, x, y - 0.75, wz + 0.08);
			back.box(0.15, 0.17, 0.04, ink.woodDark, x, y - 0.15, wz + 0.085);
		} else if (i === 3) {
			back.ring(0.11, 0.025, ink.steel, x, y - 0.12, wz + 0.08);
			back.box(0.05, 0.36, 0.03, ink.steel, x, y - 0.58, wz + 0.08);
		} else {
			back.box(0.03, 0.62, 0.03, ink.gold, x, y - 0.62, wz + 0.08);
			back.box(0.24, 0.03, 0.03, ink.gold, x, y - 0.62, wz + 0.08);
		}
	}
	for (const y of [1.65, 2.3]) {
		back.box(1.9, 0.06, 0.36, ink.woodTop, 3.35, y, wz + 0.2);
		for (const s of [-0.8, 0.8])
			back.box(0.05, 0.2, 0.26, ink.woodDark, 3.35 + s, y - 0.2, wz + 0.15);
		clutter(back, 2.5, 4.2, y + 0.06, wz + 0.2, 0.45);
	}

	// Left wall: blueprint, portrait, notes, clock and a second cupboard
	cupboard(left, wx + 0.3, 3.2, quarter, 1.15, 2.4);
	frame(left, wx, 2.35, -0.05, quarter, 1.7, 1.15, '#22557f', () => {
		// Plans for a treehouse
		for (const [x, y, w, h] of [
			[-0.25, -0.35, 0.03, 0.3],
			[0.25, -0.35, 0.03, 0.3],
			[0, -0.08, 0.62, 0.03],
			[-0.2, 0.05, 0.03, 0.2],
			[0.2, 0.05, 0.03, 0.2],
			[0, 0.22, 0.6, 0.03],
			[0.6, 0, 0.2, 0.02],
			[0.6, 0.1, 0.2, 0.02],
			[0.6, 0.2, 0.14, 0.02],
			[-0.6, -0.2, 0.2, 0.02],
			[-0.6, -0.1, 0.2, 0.02]
		])
			left.box(w, h, 0.02, '#cfe9f5', x, y - h / 2, 0.06);
	});
	frame(left, wx, 2.45, 1.55, quarter, 0.75, 0.95, '#e6cf9c', () =>
		portrait(left, '#6b4630', ink.orange)
	);
	left.box(0.02, 0.45, 0.32, ink.paper, wx + 0.02, 1.55, -1.25);
	for (let i = 0; i < 5; i++)
		left.box(0.01, 0.02, 0.2, ink.steel, wx + 0.035, 1.9 - i * 0.065, -1.25);
	left.cyl(0.24, 0.24, 0.06, ink.woodTop, wx + 0.04, 2.6, -1.3, 16, [0, 0, quarter]);
	left.cyl(0.19, 0.19, 0.07, ink.paper, wx + 0.05, 2.595, -1.3, 16, [0, 0, quarter]);
	left.box(0.02, 0.14, 0.02, ink.dark, wx + 0.1, 2.63, -1.3);
	left.box(0.02, 0.02, 0.1, ink.dark, wx + 0.1, 2.62, -1.26);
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
	tools.bucket(b, -0.65, 3.4, FLOOR);
	for (const [x, z, r, y] of [
		[-0.35, -0.02, 0.15, 0],
		[-0.3, 0.3, 0.1, 0],
		[-0.3, 0.12, 0.28, 0.07]
	])
		b.at(x + 0.2, FLOOR + y, z + 0.2, r, () => slab(b, 1.5, 0.07, 0.27, 0, 0, 0, ink.woodTop));
	for (let i = 0; i < 5; i++)
		back.box(
			0.13,
			2.1 + (i % 3) * 0.2,
			0.05,
			i % 2 ? ink.woodTop : ink.woodLight,
			1.75 + i * 0.16,
			FLOOR,
			wz + 0.22 - (i % 2) * 0.05,
			[-0.06, 0, 0]
		);
	b.at(3.3, FLOOR, 0.35, 0.6, () => {
		b.box(0.55, 0.26, 0.28, ink.red, 0, 0, 0);
		b.box(0.5, 0.03, 0.04, ink.dark, 0, 0.38, 0);
		for (const s of [-1, 1]) b.box(0.04, 0.14, 0.04, ink.dark, s * 0.22, 0.26, 0);
		b.box(0.1, 0.06, 0.02, ink.gold, 0, 0.16, 0.15);
	});
	potted(b, 0.55, FLOOR, -3.45, 1.1);
	potted(b, -4.45, FLOOR, -2.6, 0.9, ink.steelLight);

	// Lanterns on a beam
	b.box(0.13, 0.13, 8, ink.woodTop, 0.6, WALL + FLOOR, 0);
	for (const z of [-1.7, 1.7]) lantern(b, glow, 0.6, WALL + FLOOR, z, 0.35);
	// Chimney
	back.box(0.7, 4.6, 0.6, ink.stoneDark, -4.4, 0, -4.45);
	back.box(0.84, 0.18, 0.74, ink.stone, -4.4, 4.6, -4.45);

	const { x: X, z: Z } = WORKSHOP;
	const y = FLOOR;
	const player = crowd.monkey({ fur: '#5e3d2a', bib: ink.navy, top: '#3f9ac0' });
	player.place(X + ax - 0.5, y, Z + az + 0.98, Math.PI);
	const judge = crowd.monkey({ fur: '#8c5230', top: '#b8434a', glasses: true });
	judge.place(X + ax + 1.45, y, Z + az, -Math.PI / 2);
	judge.hang('box', judge.hands[1], ink.paper, [0.16, 0.22, 0.02], [0, -0.05, 0.05]);
	const counter = crowd.monkey({ fur: '#3f3a3a', face: '#c99c78', top: ink.leaf });
	counter.place(X + 2.75, y, Z - 0.88, Math.PI);
	const coin = counter.hang('disc', counter.hands[1], ink.gold, [0.13, 0.05, 0.13], [0, -0.08, 0]);

	const planer = crowd.monkey({ fur: '#7a4a2c', bib: ink.navy, top: ink.red, cap: ink.navy });
	planer.place(X - 2.45, y, Z + 1.18, 0);
	planer.hang('box', planer.hands[1], ink.steel, [0.16, 0.08, 0.32], [0, -0.06, 0.04]);
	const carver = crowd.monkey({ fur: '#4a3226', top: ink.orange, cap: ink.red });
	carver.place(X - 3.3, y, Z + 3.0, Math.PI);
	carver.hang('box', carver.hands[1], ink.steelLight, [0.04, 0.05, 0.3], [0, -0.03, 0.16]);
	const drafter = crowd.monkey({ fur: '#a2673a', top: ink.orange, cap: ink.navy });
	drafter.place(X - 3.75, y, Z + 0.35, -Math.PI / 2);
	drafter.hang('box', drafter.hands[1], ink.gold, [0.025, 0.2, 0.025], [0, -0.05, 0.04]);

	const hammerer = crowd.monkey({
		fur: '#c07a3a',
		face: '#f0cfa8',
		top: ink.steelLight,
		cap: ink.gold,
		hard: true
	});
	hammerer.place(X + hx - 1.35, y, Z + hz + 0.35, Math.PI / 2);
	hammerer.hang('box', hammerer.hands[1], ink.woodDark, [0.05, 0.05, 0.46], [0, 0, 0.18]);
	hammerer.hang('box', hammerer.hands[1], ink.steel, [0.1, 0.24, 0.12], [0, 0, 0.4]);
	const climber = crowd.monkey({ fur: '#4a3226', top: ink.red, cap: ink.gold, hard: true });
	climber.place(X + hx + 0.25, y + 1.46, Z + hz + 0.05, 0).sit(0.42);
	climber.hang('box', climber.hands[1], ink.steelLight, [0.07, 0.26, 0.07], [0, -0.08, 0]);
	const snacker = crowd.monkey({ fur: '#9a6a3e' });
	snacker.place(X + 4.4, y + 1.03, Z - 1.2, 0.5).sit(0.2);
	snacker.hang(
		'banana',
		snacker.hands[1],
		ink.gold,
		[0.11, 0.11, 0.11],
		[0, 0, 0.08],
		[0, 1.57, 0]
	);

	const smoke = [0, 1, 2, 3].map(() => crowd.loose('ball', '#9fd0dc'));
	const roof = slidingRoof(m);
	roof.position.set(X, FLOOR + WALL + 0.16, Z);

	return {
		roof(open: number) {
			roof.position.x = X - open * HALF_W * 1.5;
		},
		objects: [roof],
		animate(t: number) {
			const think = Math.sin(t * 0.9);
			player.reach(1, -1.1 + Math.max(0, think) * -0.35, -0.4);
			player.reach(0, -0.3, -2, 0.25);
			player.body.rotation.x = 0.14;
			player.head.rotation.set(0.2, think * 0.25, 0);
			judge.reach(1, -1.2, -0.6 + Math.sin(t * 1.3) * 0.18);
			judge.reach(0, -0.6, -0.9);
			judge.head.rotation.set(0.15, Math.sin(t * 0.7) * 0.35, 0);

			const c = (t * 0.45) % 1;
			const lift = Math.sin(c * Math.PI);
			counter.reach(1, -0.8 - lift * 0.9, -0.5 + lift * 0.3);
			counter.reach(0, -0.9, -0.5);
			coin.visible = c < 0.7;
			counter.head.rotation.x = 0.2 - lift * 0.25;

			const push = Math.sin(t * 2.6);
			planer.body.rotation.x = 0.3 + push * 0.09;
			planer.reach(1, -1.15 - push * 0.2, -0.25 + push * 0.2);
			planer.reach(0, -1.05 - push * 0.2, -0.35 + push * 0.2);
			planer.head.rotation.x = 0.1;
			const chip = Math.max(0, Math.sin(t * 5)) * 0.18;
			carver.body.rotation.x = 0.24;
			carver.reach(1, -1.1 - chip, -0.5);
			carver.reach(0, -1.05, -0.45);
			carver.head.rotation.set(0.15, Math.sin(t * 0.5) * 0.3, 0);
			drafter.body.rotation.x = 0.16;
			drafter.reach(1, -1.05 + Math.sin(t * 3) * 0.06, -0.4, Math.sin(t * 1.4) * 0.22);
			drafter.reach(0, -0.95, -0.4);
			drafter.head.rotation.x = 0.18 + Math.max(0, Math.sin(t * 0.6)) * -0.35;

			const beat = (t * 1.5) % 1;
			const swing = beat < 0.7 ? beat / 0.7 : 1 - (beat - 0.7) / 0.3;
			hammerer.reach(1, -0.85 - swing * 1.25, -0.5 - swing * 0.5);
			hammerer.reach(0, -1.15, -0.25);
			const tap = Math.abs(Math.sin(t * 3.4));
			climber.reach(1, -0.5 - tap * 0.7, -0.7);
			climber.reach(0, -0.5, -0.5);
			climber.head.rotation.x = 0.35;
			const bite = Math.sin(t * 1.1) * 0.5 + 0.5;
			snacker.reach(1, -0.7 - bite * 0.45, -0.9 - bite * 0.85, 0.12);
			snacker.reach(0, 0.1, -0.2);
			snacker.knees[0].rotation.x = 1.3 + Math.sin(t * 2) * 0.3;

			smoke.forEach((s, i) => {
				const k = (t * 0.16 + i / 4) % 1;
				s.position.set(X - 4.4 + Math.sin(k * 5 + i) * 0.25 + k * 0.5, 4.9 + k * 2.6, Z - 4.45);
				s.scale.setScalar(Math.sin(k * Math.PI) * 0.36 + 0.001);
			});
		}
	};
}
