import { FLOOR, HALF_D, HALF_W, WALL, hingedRoof, shell, type Rooms } from './building';
import { bench, crate, frame, lantern, portrait, slab, tools } from './furniture';
import type { Materials } from './index';
import { Batch, ink, seeded } from './kit';
import { LIBRARY } from './land';
import type { Crowd } from './people';
import { potted, vine } from './plants';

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

export function library(rooms: Rooms, crowd: Crowd, m: Materials) {
	const { b, glow, back, left } = rooms;
	shell(rooms, {
		floor: ['#9c6540', '#8d5836', '#a87049', '#94603c'],
		trim: ink.leaf,
		door: ['z', -3]
	});
	const rand = seeded(5);
	const wz = -HALF_D + 0.1;
	const wx = -HALF_W + 0.1;
	const quarter = Math.PI / 2;
	const cover = () => covers[Math.floor(rand() * covers.length)];

	/** A bookcase that stands against a wall and faces +z before it is turned. */
	const bookcase = (into: Batch, x: number, z: number, ry: number, w: number) =>
		into.at(x, FLOOR, z, ry, () => {
			into.box(w, 2.8, 0.05, ink.woodDeep, 0, 0, 0.03);
			for (const s of [-1, 1]) {
				into.box(0.09, 2.8, 0.44, ink.wood, (s * w) / 2, 0, 0.23);
				into.box(0.05, 2.5, 0.02, ink.woodTop, (s * w) / 2, 0.15, 0.455);
			}
			into.box(w + 0.2, 0.12, 0.54, ink.woodTop, 0, 2.8, 0.25);
			into.box(w + 0.1, 0.12, 0.48, ink.woodDark, 0, 0, 0.24);
			for (let r = 0; r < 5; r++) {
				const y = 0.12 + r * 0.54;
				into.box(w, 0.05, 0.42, ink.woodTop, 0, y, 0.23);
				let a = -w / 2 + 0.1;
				while (a < w / 2 - 0.12) {
					const k = rand();
					if (k < 0.05) {
						// Something other than a book: a skull-white bust, a pot or a small globe
						into.ball(
							0.1,
							['#e2d3ae', '#3b8f96', ink.gold][Math.floor(rand() * 3)],
							a + 0.12,
							y + 0.17,
							0.25,
							1
						);
						into.cyl(0.04, 0.08, 0.07, ink.woodDark, a + 0.12, y + 0.05, 0.25, 7);
						a += 0.27;
					} else if (k < 0.12) {
						for (let i = 0; i < 4; i++)
							into.box(0.3, 0.055, 0.22, cover(), a + 0.17, y + 0.05 + i * 0.057, 0.25, [
								0,
								rand() * 0.3 - 0.15,
								0
							]);
						a += 0.36;
					} else {
						const t = 0.055 + rand() * 0.06;
						const h = 0.27 + rand() * 0.16;
						into.box(t - 0.008, h, 0.27, cover(), a + t / 2, y + 0.05, 0.24 + rand() * 0.03, [
							0,
							0,
							k > 0.95 ? -0.16 : 0
						]);
						if (k > 0.55)
							into.box(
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
		});
	bookcase(back, -3.55, wz, 0, 2.3);
	bookcase(back, -1.1, wz, 0, 2.3);
	bookcase(back, 1.35, wz, 0, 2.3);
	bookcase(left, wx, -1.7, quarter, 2.9);
	bookcase(left, wx, 1.75, quarter, 2.9);
	for (const x of [-3.6, -0.6]) potted(back, x, FLOOR + 2.92, wz + 0.28, 0.6, ink.steelLight);
	for (let i = 0; i < 6; i++)
		back.box(0.3, 0.07, 0.24, cover(), 1.6, FLOOR + 2.92 + i * 0.07, wz + 0.28, [0, i * 0.3, 0]);
	vine(back, -4.4, FLOOR + 2.95, wz + 0.56, 0.9);
	vine(back, 0.25, FLOOR + 2.95, wz + 0.56, 1.3);
	vine(left, wx + 0.56, FLOOR + 2.95, 3.1, 1.2);

	// Reading nook on the back wall: round window, portraits
	back.cyl(0.66, 0.66, 0.08, ink.woodTop, 3.75, 2.15, wz + 0.02, 24, [quarter, 0, 0]);
	glow.cyl(0.55, 0.55, 0.1, '#1f7f9c', 3.75, 2.14, wz + 0.03, 24, [quarter, 0, 0]);
	back.box(1.1, 0.05, 0.12, ink.woodTop, 3.75, 2.165, wz + 0.05);
	back.box(0.05, 1.1, 0.12, ink.woodTop, 3.75, 1.64, wz + 0.05);
	frame(back, 2.85, 1.35, wz, 0, 0.45, 0.6, '#d9c08a', () =>
		back.at(0, 0.05, 0, 0, () => portrait(back, '#8c5230', ink.leaf))
	);

	// Ladder on a rail
	back.box(7.4, 0.05, 0.05, ink.gold, -1.1, FLOOR + 2.55, wz + 0.56);
	for (const s of [-1, 1])
		back.box(0.07, 2.75, 0.07, ink.bamboo, -0.9 + s * 0.24, FLOOR, -3.1, [-0.13, 0, 0]);
	for (let i = 0; i < 8; i++)
		back.box(0.46, 0.05, 0.07, ink.woodTop, -0.9, FLOOR + 0.25 + i * 0.32, -2.95 - i * 0.043);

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
		// A bowl of bananas keeps everyone going
		b.cyl(0.18, 0.09, 0.09, '#3b8f96', 0.75, 0, -0.12, 10);
		for (let i = 0; i < 4; i++)
			b.ring(0.12, 0.035, ink.gold, 0.75, 0.09 + i * 0.02, -0.12, [quarter, i * 0.4, i * 1.4], 2.1);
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
			4.15 + Math.sin(i * 2.1) * 0.22,
			FLOOR,
			0.5 + Math.cos(i * 2.1) * 0.22
		);
	b.ring(0.42, 0.035, ink.gold, 4.15, FLOOR + 0.72, 0.5, [quarter, 0, 0]);
	b.ball(0.36, '#2f8fb0', 4.15, FLOOR + 0.76, 0.5, 3);
	for (const [a, e, s] of [
		[0.4, 0.4, 0.17],
		[1.6, 0.1, 0.2],
		[2.9, 0.5, 0.15],
		[4.2, 0, 0.18],
		[5.2, 0.6, 0.14],
		[0.9, -0.3, 0.12]
	])
		b.ball(
			s,
			ink.lime,
			4.15 + Math.sin(a) * Math.cos(e) * 0.25,
			FLOOR + 0.76 + Math.sin(e) * 0.25,
			0.5 + Math.cos(a) * Math.cos(e) * 0.25,
			1
		);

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
	const [mx, mz] = [-0.7, 2.75];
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
			b.ring(0.1, 0.03, ink.gold, -0.62, 0.03, 0.15, [quarter, 0, 0], 2.1);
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
	b.cyl(0.36, 0.38, 0.14, '#2c7da3', 2.1, FLOOR, 1.55, 14);
	b.cyl(0.33, 0.35, 0.12, ink.gold, 3, FLOOR, 1.6, 14);
	pile(2.55, FLOOR, 1.1, 7);
	pile(2.95, FLOOR, 2.35, 5);
	pile(-3.9, FLOOR, 0.05, 9);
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
	potted(b, -3.95, FLOOR, 0.7, 1.15);

	b.box(HALF_W * 2, 0.13, 0.13, ink.woodTop, 0, WALL + FLOOR, 0.2);
	for (const x of [-2.4, 2.2]) lantern(b, glow, x, WALL + FLOOR, 0.2, 0.4);

	// Porch
	b.box(2.2, 0.1, 0.8, ink.stone, -3, 0, 4.5);
	b.box(2.5, 0.05, 1.1, ink.stoneDark, -3, 0, 4.6);
	for (const s of [-1, 1]) {
		b.cyl(0.13, 0.17, WALL + 0.1, ink.woodTop, -3 + s * 0.95, 0.1, 4.35, 10);
		b.box(0.42, 0.12, 0.42, ink.woodDark, -3 + s * 0.95, WALL + 0.16, 4.35);
		lantern(b, glow, -3 + s * 0.62, WALL + 0.25, 4.5, 0.25);
	}
	b.box(2.4, 0.24, 0.5, ink.leaf, -3, WALL + 0.28, 4.3);
	vine(b, -4.05, WALL + 0.3, 4.55, 1.5);
	vine(b, -1.95, WALL + 0.3, 4.55, 1);

	const { x: X, z: Z } = LIBRARY;
	const y = FLOOR;
	const reader = crowd.monkey({ fur: '#4a3226', top: '#e2d3ae', glasses: true });
	reader.place(X + rx, y, Z + rz + 0.05).sit(0.46);
	const book = reader.book('#b8434a');
	const student = crowd.monkey({ fur: '#c07a3a', face: '#f0cfa8', top: '#7d4a6b' });
	student.place(X - 0.45, y, Z - 1.27).sit(0.42);
	student.hang(
		'box',
		student.hands[1],
		ink.paper,
		[0.025, 0.24, 0.025],
		[0, 0.03, 0.04],
		[0.5, 0, 0]
	);
	const scholar = crowd.monkey({
		fur: '#c9c2b4',
		face: '#d99c7c',
		top: '#3b8f96',
		glasses: true,
		mane: '#f1ece0'
	});
	scholar.place(X + 1.25, y, Z + 0.47, Math.PI).sit(0.42);
	const sleeper = crowd.monkey({ fur: '#6b4630', bib: ink.navy, top: ink.gold });
	sleeper.place(X - 0.7, y, Z + 0.5, Math.PI).sit(0.42);
	const climber = crowd.monkey({ fur: '#7a4a2c', top: ink.leafLight, cap: ink.red });
	climber.place(X - 0.9, y + 0.85, Z - 2.72, Math.PI);
	climber.hang('box', climber.hands[1], ink.orange, [0.08, 0.3, 0.22], [0, -0.08, 0]);
	const typist = crowd.monkey({ fur: '#3f3a3a', face: '#c99c78' });
	typist.place(X + mx - 0.15, y, Z + mz - 0.73).sit(0.42);
	const small = crowd.monkey({ fur: '#a2673a', top: ink.red });
	small.root.scale.setScalar(0.85);
	small.place(X + 2.1, y + 0.12, Z + 1.55, 0.9).squat();
	const smallBook = small.book(ink.gold);
	const teller = crowd.monkey({ fur: '#5e3d2a', bib: ink.leaf, top: ink.paper });
	teller.place(X + 3, y + 0.1, Z + 1.6, -0.9).squat();
	teller.book('#27597c');
	// One reads upside down from the beam
	const hanger = crowd.monkey({ fur: '#8c5230', mane: ink.orange });
	hanger.place(X - 2.75, WALL + FLOOR + 0.05, Z + 0.2);
	hanger.root.rotation.z = Math.PI;
	hanger.body.position.y = 0.42;
	hanger.book('#3f8a5c');

	const halves = ([-1, 1] as const).map((s) => {
		const r = hingedRoof(m, s);
		r.position.set(X, FLOOR + WALL + 0.14, Z + s * HALF_D);
		return r;
	});

	return {
		roof(open: number) {
			halves[0].rotation.x = -open * 2.05;
			halves[1].rotation.x = open * 2.05;
		},
		objects: halves,
		animate(t: number) {
			reader.head.rotation.y = Math.sin(t * 0.8) * 0.18;
			book.rotation.z = Math.sin(t * 0.5) * 0.03;
			// Now and then a page is turned.
			const turn = Math.max(0, Math.sin(t * 0.9) - 0.85) / 0.15;
			reader.reach(1, -0.6 - turn * 0.2, -0.95 - turn * 0.35, -0.1 - turn * 0.3);
			scholar.reach(1, -0.95, -0.55, Math.sin(t * 0.8) * 0.15);
			scholar.reach(0, -0.7, -1.7, 0.2);
			scholar.head.rotation.set(0.3, Math.sin(t * 0.55 + 2) * 0.3, 0);

			const write = t % 6 < 4.2;
			student.reach(0, -0.85, -0.6, -0.2);
			student.reach(
				1,
				-0.9 + (write ? Math.sin(t * 9) * 0.05 : -0.1),
				-0.6,
				write ? Math.sin(t * 4) * 0.1 : 0
			);
			student.body.rotation.x = 0.14;
			student.head.rotation.x = write ? 0.35 : -0.2;
			// Asleep on the table
			sleeper.body.rotation.x = 0.5 + Math.sin(t * 1.2) * 0.025;
			sleeper.head.rotation.set(0.35, 0, 0.5);
			sleeper.reach(0, -1.5, -0.3, 0.2);
			sleeper.reach(1, -1.5, -0.6, -0.2);

			const stretch = Math.sin(t * 0.7) * 0.5 + 0.5;
			climber.reach(1, -1.5 - stretch * 1.1, -0.35);
			climber.reach(0, -1.5, -0.5);
			climber.hips[1].rotation.x = -0.7;
			climber.knees[1].rotation.x = 0.9;
			climber.head.rotation.x = -0.25;

			const typing = t % 9 < 6.5;
			const k = typing ? 1 : 0;
			typist.reach(0, -0.95 + k * Math.max(0, Math.sin(t * 13)) * -0.22, -0.5);
			typist.reach(1, -0.95 + k * Math.max(0, Math.sin(t * 11 + 2)) * -0.22, -0.5);
			typist.head.rotation.set(
				typing ? 0.2 + Math.sin(t * 6) * 0.04 : -0.1,
				typing ? 0 : Math.sin(t * 2.2) * 0.5,
				0
			);

			small.head.rotation.y = Math.sin(t * 0.9) * 0.4;
			smallBook.rotation.z = Math.sin(t) * 0.05;
			teller.head.rotation.set(0.1, Math.sin(t * 1.3) * 0.25, 0);
			hanger.root.rotation.set(Math.sin(t * 1.1) * 0.1, 0.5, Math.PI + Math.sin(t * 0.9) * 0.08);
		}
	};
}
