import { Object3D } from 'three';
import { FLOOR, HALF_D, HALF_W, WALL, shell, slidingRoof } from './building';
import type { Materials } from './index';
import { Batch, ink } from './kit';
import { WORKSHOP } from './land';
import type { Crowd } from './people';

/** Where each project's bench stands, for its label. */
export const benches: Record<string, [number, number, number]> = {
	'battle-review': [WORKSHOP.x - 2.6, 2.9, WORKSHOP.z - 1.9],
	'tup-calculator': [WORKSHOP.x + 2.5, 3.1, WORKSHOP.z - 2.1]
};

export function workshop(b: Batch, glass: Batch, glow: Batch, crowd: Crowd, m: Materials) {
	shell(b, glass, {
		at: WORKSHOP,
		floor: '#b9bdbb',
		plank: '#a9aeac',
		trim: ink.orange,
		door: ['x', 1.5]
	});
	const back = -HALF_D + 0.1;
	const left = -HALF_W + 0.1;

	// Tool wall
	b.box(3.6, 1.35, 0.06, ink.woodLight, -0.1, 1.75, back + 0.03);
	const tools = [ink.red, ink.navy, ink.orange, ink.leaf, ink.metal, ink.red, ink.navy];
	tools.forEach((c, i) => {
		const x = -1.6 + i * 0.5;
		b.box(0.07, 0.55, 0.05, ink.woodDark, x, 1.95, back + 0.1);
		if (i % 3 === 0) b.box(0.34, 0.16, 0.08, c, x, 2.5, back + 0.1);
		else if (i % 3 === 1) b.cyl(0.13, 0.13, 0.06, c, x, 2.5, back + 0.12, 12, [Math.PI / 2, 0, 0]);
		else b.box(0.2, 0.36, 0.05, c, x, 2.4, back + 0.1);
	});

	// Blueprint and cabinets on the left wall
	b.box(0.05, 1.3, 2, ink.navy, left + 0.03, 1.6, 1.5);
	for (const [y, z, h, w] of [
		[1.85, 1.1, 0.04, 0.7],
		[2.5, 1.1, 0.04, 0.7],
		[1.85, 1.45, 0.69, 0.04],
		[1.85, 0.75, 0.69, 0.04],
		[1.9, 2.05, 0.04, 0.5],
		[2.15, 2.05, 0.04, 0.5],
		[2.4, 2.05, 0.04, 0.3]
	])
		b.box(0.03, h, w, '#cfe3ee', left + 0.06, y, z);
	for (let i = 0; i < 3; i++) {
		b.box(0.6, 0.85, 0.8, i % 2 ? ink.red : ink.orange, left + 0.35, FLOOR, 0.7 + i * 0.85);
		for (let k = 0; k < 3; k++)
			b.box(0.03, 0.05, 0.4, ink.wall, left + 0.67, FLOOR + 0.17 + k * 0.26, 0.7 + i * 0.85);
	}

	// Battle Review: a card table under a board that rates each turn
	const [ax, az] = [-2.7, -1.7];
	b.box(2.3, 0.1, 1.35, ink.woodDark, ax, FLOOR + 0.72, az);
	for (const s of [-1, 1])
		for (const d of [-1, 1])
			b.box(0.1, 0.72, 0.1, ink.woodDark, ax + s * 1.02, FLOOR, az + d * 0.55);
	b.box(1.05, 0.03, 1.15, '#3b79a8', ax - 0.54, FLOOR + 0.82, az);
	b.box(1.05, 0.03, 1.15, '#c9504a', ax + 0.54, FLOOR + 0.82, az);
	for (const s of [-1, 1])
		for (let i = 0; i < 3; i++) {
			b.box(0.2, 0.02, 0.28, ink.paper, ax + s * 0.8, FLOOR + 0.85, az - 0.36 + i * 0.36);
			b.box(
				0.12,
				0.02,
				0.12,
				[ink.gold, ink.leaf, ink.orange][i],
				ax + s * 0.8,
				FLOOR + 0.86,
				az - 0.4 + i * 0.36
			);
		}
	for (const s of [-1, 1]) {
		b.box(0.3, 0.02, 0.42, ink.paper, ax + s * 0.27, FLOOR + 0.85, az);
		b.cyl(0.04, 0.16, 0.3, s < 0 ? ink.navy : ink.red, ax + s * 0.27, FLOOR + 0.87, az, 8);
		b.ball(0.1, s < 0 ? ink.navy : ink.red, ax + s * 0.27, FLOOR + 1.2, az, 2);
	}
	b.box(2, 1.15, 0.1, ink.dark, ax - 0.55, 2, back + 0.06);
	[0.35, 0.6, 0.5, 0.85, 0.25, 0.7].forEach((h, i) =>
		glow.box(
			0.2,
			h,
			0.04,
			h > 0.55 ? '#8fdc9a' : h > 0.4 ? '#ffd766' : '#ff8d7a',
			ax - 1.3 + i * 0.3,
			2.12,
			back + 0.14
		)
	);

	// TUP Calculator: a big calculator beside coins that grow year by year
	const [cx, cz] = [2.6, -1.9];
	b.box(1.5, 0.35, 0.9, ink.woodDark, 3.7, FLOOR, -2.9);
	b.box(1.2, 1.75, 0.28, ink.navy, 3.7, FLOOR + 0.35, -2.9, [-0.12, 0, 0]);
	glow.box(0.95, 0.42, 0.05, '#c8f0c0', 3.7, FLOOR + 1.52, -2.79, [-0.12, 0, 0]);
	for (let r = 0; r < 3; r++)
		for (let c = 0; c < 3; c++)
			b.box(
				0.24,
				0.22,
				0.08,
				c === 2 ? ink.orange : ink.paper,
				3.38 + c * 0.32,
				FLOOR + 0.55 + r * 0.31,
				-2.69 - r * 0.035,
				[-0.12, 0, 0]
			);
	b.box(2.9, 0.14, 0.7, ink.woodLight, cx - 0.3, FLOOR, cz + 0.2);
	for (let i = 0; i < 5; i++)
		for (let k = 0; k <= i * 1.6 + 1; k++)
			b.cyl(
				0.21,
				0.21,
				0.085,
				k % 2 ? ink.gold : '#d9a52f',
				cx - 1.45 + i * 0.52,
				FLOOR + 0.14 + k * 0.095,
				cz + 0.2,
				14
			);

	// The next build: a house frame on trestles
	const [hx, hz] = [-1.1, 1.85];
	b.box(3, 0.12, 2.1, ink.wood, hx, FLOOR, hz);
	for (const x of [-1.35, -0.45, 0.45, 1.35])
		for (const z of [-0.9, 0.9]) {
			b.box(0.1, 1.15, 0.1, ink.woodLight, hx + x, FLOOR + 0.12, hz + z);
			b.box(0.09, 0.09, 1.25, ink.woodLight, hx + x, FLOOR + 1.52, hz + z / 2, [
				z > 0 ? 0.72 : -0.72,
				0,
				0
			]);
		}
	for (const z of [-0.9, 0.9]) b.box(2.8, 0.1, 0.1, ink.woodLight, hx, FLOOR + 1.24, hz + z);
	b.box(1.9, 0.1, 0.1, ink.woodLight, hx - 0.45, FLOOR + 1.98, hz);
	b.box(0.8, 1.05, 0.06, ink.wall, hx - 0.9, FLOOR + 0.12, hz - 0.9);

	// Saw horse
	b.box(1.5, 0.09, 0.32, ink.woodLight, 2.4, FLOOR + 0.62, 2.55);
	for (const s of [-1, 1]) {
		b.box(0.08, 0.66, 0.08, ink.woodDark, 2.4 + s * 0.5, FLOOR, 2.4, [0.25, 0, 0]);
		b.box(0.08, 0.66, 0.08, ink.woodDark, 2.4 + s * 0.5, FLOOR, 2.7, [-0.25, 0, 0]);
	}

	// Hanging lamps on a beam
	b.box(0.12, 0.12, 8, ink.orange, 0.6, WALL + FLOOR, 0);
	for (const z of [-1.8, 1.4]) {
		b.box(0.03, 0.5, 0.03, ink.dark, 0.6, WALL - 0.32, z);
		b.cyl(0.08, 0.3, 0.24, ink.orange, 0.6, WALL - 0.55, z, 14);
		glow.ball(0.13, '#fff0c0', 0.6, WALL - 0.55, z);
	}
	// Chimney
	b.box(0.7, 5, 0.7, ink.wallShade, -4.4, 0, -4.45);
	b.box(0.84, 0.18, 0.84, ink.orange, -4.4, 5, -4.45);

	const { x: X, z: Z } = WORKSHOP;
	const y = FLOOR;
	const skins = ['#f0c39c', '#8d5a3b', '#c98f65', '#e2ab82'];

	const player = crowd.person({ skin: skins[2], hair: '#2a1d18', top: '#3b79a8', legs: '#33404a' });
	player.place(X + ax - 0.5, y, Z + az + 1.05, Math.PI);
	const judge = crowd.person({
		skin: skins[0],
		hair: '#7a3f22',
		top: '#c9504a',
		legs: '#33404a',
		long: true
	});
	judge.place(X + ax + 1.55, y, Z + az - 0.1, -Math.PI / 2);
	judge.hang('box', judge.hands[1], ink.paper, [0.16, 0.22, 0.02], [0, -0.05, 0.05]);

	const counter = crowd.person({ skin: skins[1], hair: '#1c1614', top: ink.leaf, legs: '#54493f' });
	counter.place(X + cx + 0.35, y, Z + cz + 1.05, Math.PI);
	const coin = counter.hang('disc', counter.hands[1], ink.gold, [0.17, 0.06, 0.17], [0, -0.08, 0]);

	const hammerer = crowd.person({
		skin: skins[3],
		hair: '#33241c',
		top: ink.orange,
		legs: ink.navy,
		helmet: ink.gold
	});
	hammerer.place(X + hx + 2, y, Z + hz + 0.4, -Math.PI / 2);
	const hold = hammerer.hands[1];
	hammerer.hang('box', hold, ink.woodDark, [0.05, 0.05, 0.5], [0, 0, 0.18]);
	hammerer.hang('box', hold, ink.metal, [0.1, 0.24, 0.12], [0, 0, 0.42]);

	const climber = crowd.person({
		skin: skins[1],
		hair: '#33241c',
		top: ink.red,
		legs: ink.navy,
		helmet: ink.gold
	});
	climber.place(X + hx + 0.5, y + 0.55, Z + hz + 0.15, 0);
	climber.sit(1.1);
	climber.hang('box', climber.hands[1], ink.metal, [0.08, 0.28, 0.08], [0, -0.08, 0]);

	const sawyer = crowd.person({
		skin: skins[0],
		hair: '#33241c',
		top: '#5b8f8a',
		legs: '#54493f',
		helmet: ink.wall
	});
	sawyer.place(X + 2.4, y, Z + 1.75, 0);
	sawyer.hang('box', sawyer.hands[1], ink.metal, [0.03, 0.2, 0.6], [0, -0.1, 0.22]);

	const smoke = [0, 1, 2, 3].map(() => {
		const o = new Object3D();
		crowd.scene.add(o);
		crowd.hung.push({ part: 'ball', node: o, color: '#eef0ea' });
		return o;
	});

	const roof = slidingRoof(m);
	roof.position.set(X, FLOOR + WALL + 0.14, Z);

	return {
		roof(open: number) {
			roof.position.x = X - open * HALF_W * 1.5;
		},
		objects: [roof],
		animate(t: number) {
			const think = Math.sin(t * 0.9);
			player.reach(1, -0.95 + Math.max(0, think) * -0.35, -0.5);
			player.reach(0, -0.25, -1.9, 0.25);
			player.body.rotation.x = 0.16;
			player.head.rotation.set(0.25, think * 0.25, 0);
			judge.reach(1, -1.05, -0.7 + Math.sin(t * 1.3) * 0.18);
			judge.reach(0, -0.3, -1.2);
			judge.head.rotation.set(0.2, Math.sin(t * 0.7) * 0.35, 0);

			const c = (t * 0.45) % 1;
			const lift = Math.sin(c * Math.PI);
			counter.reach(1, -0.5 - lift * 1.1, -0.5 + lift * 0.3);
			counter.reach(0, -0.6, -0.6);
			coin.visible = c < 0.7;
			counter.head.rotation.x = 0.2 - lift * 0.25;
			counter.root.rotation.y = Math.PI + Math.sin(t * 0.45) * 0.25;

			const beat = (t * 1.5) % 1;
			const swing = beat < 0.7 ? beat / 0.7 : 1 - (beat - 0.7) / 0.3;
			hammerer.reach(1, -0.85 - swing * 1.25, -0.5 - swing * 0.5);
			hammerer.reach(0, -1.15, -0.25);
			hammerer.head.rotation.x = 0.15;

			const tap = Math.abs(Math.sin(t * 3.4));
			climber.reach(1, -0.5 - tap * 0.7, -0.7);
			climber.reach(0, -0.5, -0.7);
			climber.head.rotation.x = 0.35;

			const pull = Math.sin(t * 4.4);
			sawyer.reach(1, -0.7 + pull * 0.3, -0.45 - pull * 0.3);
			sawyer.reach(0, -0.8, -0.2);
			sawyer.body.rotation.x = 0.3 + pull * 0.04;

			smoke.forEach((s, i) => {
				const k = (t * 0.16 + i / 4) % 1;
				s.position.set(X - 4.4 + Math.sin(k * 5 + i) * 0.25 + k * 0.5, 5.3 + k * 2.6, Z - 4.45);
				s.scale.setScalar(Math.sin(k * Math.PI) * 0.36 + 0.001);
			});
		}
	};
}
