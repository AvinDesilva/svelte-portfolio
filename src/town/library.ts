import { FLOOR, HALF_D, HALF_W, WALL, hingedRoof, shell } from './building';
import type { Materials } from './index';
import { Batch, ink, seeded } from './kit';
import { LIBRARY } from './land';
import type { Crowd } from './people';

const covers = [
	'#cf3f3a',
	'#2c4468',
	'#efc044',
	'#5f9150',
	'#f39a2d',
	'#7d4a6b',
	'#4a8f93',
	'#e9dcc2',
	'#8c3b36'
];

export function library(b: Batch, glass: Batch, glow: Batch, crowd: Crowd, m: Materials) {
	shell(b, glass, {
		at: LIBRARY,
		floor: '#c4925f',
		plank: '#ae7f50',
		trim: ink.navy,
		door: ['z', -3]
	});
	const rand = seeded(5);
	const back = -HALF_D + 0.1;
	const left = -HALF_W + 0.1;

	/** A bookcase against the back wall, or turned to stand against the left one. */
	const bookcase = (along: number, width: number, wall: 'back' | 'left') => {
		const put = (
			w: number,
			h: number,
			d: number,
			c: string,
			a: number,
			y: number,
			out: number,
			tilt = 0
		) =>
			wall === 'back'
				? b.box(w, h, d, c, a, y, back + out, [0, 0, tilt])
				: b.box(d, h, w, c, left + out, y, a, [tilt, 0, 0]);
		put(width, 2.75, 0.06, ink.woodDark, along, FLOOR, 0.04);
		for (let r = 0; r <= 5; r++)
			put(width, 0.06, 0.42, ink.woodDark, along, FLOOR + r * 0.54, 0.22);
		for (const s of [-1, 1])
			put(0.07, 2.76, 0.42, ink.woodDark, along + (s * width) / 2, FLOOR, 0.22);
		for (let r = 0; r < 5; r++) {
			let a = along - width / 2 + 0.08;
			while (a < along + width / 2 - 0.2) {
				const w = 0.07 + rand() * 0.08;
				if (rand() > 0.07) {
					const h = 0.3 + rand() * 0.15;
					put(
						w - 0.012,
						h,
						0.28,
						covers[Math.floor(rand() * covers.length)],
						a + w / 2,
						FLOOR + r * 0.54 + 0.06,
						0.2
					);
				} else a += 0.12;
				a += w;
			}
		}
	};
	bookcase(-3.35, 2.4, 'back');
	bookcase(-0.8, 2.4, 'back');
	bookcase(1.75, 2.4, 'back');
	bookcase(-1.6, 3, 'left');
	bookcase(1.9, 3, 'left');

	// Round window at the end of the back wall
	b.cyl(0.72, 0.72, 0.08, ink.navy, 4, 1.7, back + 0.03, 28, [Math.PI / 2, 0, 0]);
	b.cyl(0.6, 0.6, 0.1, '#bfe6ea', 4, 1.69, back + 0.04, 28, [Math.PI / 2, 0, 0]);
	b.box(1.2, 0.05, 0.12, ink.navy, 4, 1.715, back + 0.05);
	b.box(0.05, 1.2, 0.12, ink.navy, 4, 1.14, back + 0.05);

	// Ladder
	for (const s of [-1, 1])
		b.box(0.07, 2.75, 0.07, ink.gold, -0.7 + s * 0.24, FLOOR, -3.1, [-0.16, 0, 0]);
	for (let i = 0; i < 7; i++)
		b.box(0.46, 0.05, 0.07, ink.gold, -0.7, FLOOR + 0.3 + i * 0.36, -2.93 - i * 0.055);

	// Rug and the long study table
	b.box(4.4, 0.02, 2.5, '#8c3b36', 0.4, FLOOR + 0.005, -0.3);
	b.box(4, 0.02, 2.1, '#c96a52', 0.4, FLOOR + 0.02, -0.3);
	b.box(3.1, 0.1, 1.05, ink.woodDark, 0.4, FLOOR + 0.72, -0.3);
	for (const s of [-1, 1]) b.box(0.14, 0.72, 0.85, ink.woodDark, 0.4 + s * 1.3, FLOOR, -0.3);
	for (const s of [-1, 1]) {
		b.cyl(0.03, 0.09, 0.28, ink.gold, 0.4 + s * 0.45, FLOOR + 0.82, -0.3, 10);
		glow.cyl(0.08, 0.2, 0.15, '#8fdc9a', 0.4 + s * 0.45, FLOOR + 1.08, -0.3, 14);
	}
	const pile = (x: number, y: number, z: number, n: number) => {
		for (let i = 0; i < n; i++)
			b.box(0.36, 0.07, 0.27, covers[Math.floor(rand() * covers.length)], x, y + i * 0.072, z, [
				0,
				rand() * 0.6 - 0.3,
				0
			]);
	};
	pile(1.6, FLOOR + 0.82, -0.45, 5);
	pile(-0.85, FLOOR + 0.82, -0.05, 3);
	const paper = (x: number, z: number) => b.box(0.3, 0.015, 0.4, ink.paper, x, FLOOR + 0.82, z);
	paper(-0.35, -0.52);
	paper(1.1, -0.05);
	const stool = (x: number, z: number) => b.cyl(0.21, 0.18, 0.42, ink.navy, x, FLOOR, z, 14);
	stool(-0.35, -1.2);
	stool(1.1, 0.62);

	// Reading corner: armchair, lamp, globe
	const [rx, rz] = [3.35, -2.3];
	b.box(1, 0.4, 0.9, ink.orange, rx, FLOOR, rz);
	b.box(1, 0.75, 0.24, ink.orange, rx, FLOOR + 0.35, rz - 0.42);
	for (const s of [-1, 1]) b.box(0.2, 0.62, 0.9, '#dd8420', rx + s * 0.5, FLOOR, rz);
	b.cyl(0.03, 0.03, 1.75, ink.dark, rx + 1, FLOOR, rz - 0.3, 8);
	b.cyl(0.18, 0.2, 0.05, ink.dark, rx + 1, FLOOR, rz - 0.3, 14);
	glow.cyl(0.15, 0.3, 0.32, '#ffe6a6', rx + 1, FLOOR + 1.7, rz - 0.3, 16);
	b.cyl(0.06, 0.24, 0.6, ink.woodDark, 4.1, FLOOR, 0.4, 12);
	b.ball(0.36, '#5fa9b8', 4.1, FLOOR + 0.92, 0.4);
	b.box(0.3, 0.26, 0.1, ink.leafLight, 4.02, FLOOR + 0.86, 0.7, [0, -0.1, 0.3]);

	// The monkey's typewriter, with everything it has written so far
	const [mx, mz] = [-0.5, 2.45];
	b.box(1.5, 0.09, 0.8, ink.woodLight, mx, FLOOR + 0.66, mz);
	for (const s of [-1, 1]) b.box(0.1, 0.66, 0.7, ink.woodDark, mx + s * 0.62, FLOOR, mz);
	b.box(0.52, 0.16, 0.36, ink.red, mx - 0.1, FLOOR + 0.75, mz + 0.06);
	b.box(0.5, 0.12, 0.16, ink.dark, mx - 0.1, FLOOR + 0.9, mz + 0.14);
	b.box(0.34, 0.36, 0.02, ink.paper, mx - 0.1, FLOOR + 0.97, mz + 0.18, [0.2, 0, 0]);
	b.cyl(0.2, 0.18, 0.4, ink.woodDark, mx - 0.1, FLOOR, mz - 0.75, 14);
	for (let i = 0; i < 9; i++)
		b.box(
			0.32,
			0.035,
			0.4,
			i % 2 ? ink.paper : '#ece4cf',
			mx + 0.52,
			FLOOR + 0.75 + i * 0.036,
			mz,
			[0, rand() * 0.5 - 0.25, 0]
		);
	for (const [x, z, r] of [
		[0.9, 2.9, 0.4],
		[0.6, 3.3, 1.2],
		[1.3, 2.3, 2]
	] as const)
		b.box(0.3, 0.012, 0.38, ink.paper, x, FLOOR + 0.02, z, [0, r, 0]);

	// Steps, columns and a bench outside
	b.box(2.2, 0.1, 0.8, ink.wall, -3, 0, 4.5);
	for (const s of [-1, 1]) {
		b.cyl(0.13, 0.16, WALL + 0.1, ink.wall, -3 + s * 0.95, 0.1, 4.35, 14);
		b.box(0.42, 0.12, 0.42, ink.navy, -3 + s * 0.95, WALL + 0.16, 4.35);
	}
	b.box(2.4, 0.24, 0.5, ink.navy, -3, WALL + 0.28, 4.3);

	const { x: X, z: Z } = LIBRARY;
	const y = FLOOR;
	const reader = crowd.person({
		skin: '#8d5a3b',
		hair: '#1c1614',
		top: '#e9dcc2',
		legs: ink.navy,
		long: true
	});
	reader.place(X + rx, y, Z + rz + 0.1).sit(0.44);
	const book = reader.book('#cf3f3a');
	const student = crowd.person({
		skin: '#f0c39c',
		hair: '#c98a3b',
		top: '#7d4a6b',
		legs: '#33404a'
	});
	student.place(X - 0.35, y, Z - 1.15).sit(0.46);
	student.hang('box', student.hands[1], ink.dark, [0.025, 0.2, 0.025], [0, -0.06, 0.04]);
	const scholar = crowd.person({
		skin: '#c98f65',
		hair: '#dedad2',
		top: '#4a8f93',
		legs: '#54493f'
	});
	scholar.place(X + 1.1, y, Z + 0.58, Math.PI).sit(0.46);
	const scholarBook = scholar.book(ink.gold);
	const climber = crowd.person({
		skin: '#e2ab82',
		hair: '#5a2f1c',
		top: ink.leaf,
		legs: '#54493f',
		long: true
	});
	climber.place(X - 0.7, y + 0.82, Z - 2.72, Math.PI);
	climber.hang('box', climber.hands[1], ink.orange, [0.08, 0.3, 0.22], [0, -0.08, 0]);
	const monkey = crowd.person({
		skin: '#d9a77c',
		hair: '#5e3d2a',
		top: '#6b4630',
		legs: '#5e3d2a',
		monkey: true
	});
	monkey.place(X + mx - 0.1, y, Z + mz - 0.72).sit(0.44);

	const halves = ([-1, 1] as const).map((s) => {
		const r = hingedRoof(m, s);
		r.position.set(X, FLOOR + WALL + 0.12, Z + s * HALF_D);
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
			reader.reach(1, -0.55 - turn * 0.2, -1.05 - turn * 0.35, -0.12 - turn * 0.3);
			scholarBook.rotation.z = Math.sin(t * 0.6 + 1) * 0.03;
			scholar.head.rotation.y = Math.sin(t * 0.55 + 2) * 0.3;

			const write = t % 6 < 4.2;
			student.reach(0, -0.7, -0.75, -0.2);
			student.reach(
				1,
				-0.75 + (write ? Math.sin(t * 9) * 0.05 : -0.1),
				-0.7,
				write ? Math.sin(t * 4) * 0.1 : 0
			);
			student.body.rotation.x = 0.14;
			student.head.rotation.x = write ? 0.4 : -0.2;

			const stretch = Math.sin(t * 0.7) * 0.5 + 0.5;
			climber.reach(1, -1.5 - stretch * 1.1, -0.35);
			climber.reach(0, -1.4, -0.5);
			climber.hips[1].rotation.x = -0.7;
			climber.knees[1].rotation.x = 0.9;
			climber.head.rotation.x = -0.25;

			const typing = t % 9 < 6.5;
			const k = typing ? 1 : 0;
			monkey.reach(0, -0.75 + k * Math.max(0, Math.sin(t * 13)) * -0.22, -0.65);
			monkey.reach(1, -0.75 + k * Math.max(0, Math.sin(t * 11 + 2)) * -0.22, -0.65);
			monkey.head.rotation.set(
				typing ? 0.25 + Math.sin(t * 6) * 0.04 : -0.1,
				typing ? 0 : Math.sin(t * 2.2) * 0.5,
				0
			);
		}
	};
}
