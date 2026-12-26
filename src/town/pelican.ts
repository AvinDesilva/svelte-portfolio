import { CatmullRomCurve3, Object3D, Vector3 } from 'three';
import { ink } from './kit';
import { LIBRARY, dockEnd } from './land';
import type { Crowd } from './people';

/** Seconds from one delivery to the next, and when the bird lands and leaves again. */
const ROUND = 36;
const LANDS = 8;
const LEAVES = 16;
const AWAY = 24;

const smooth = (t: number) => {
	const k = Math.min(1, Math.max(0, t));
	return k * k * (3 - 2 * k);
};

/** A pelican that flies books in to the dock behind the library, and the monkey who takes them. */
export function createPelican(crowd: Crowd) {
	const bird = new Object3D();
	crowd.scene.add(bird);
	const joint = (on: Object3D, x: number, y: number, z: number) => {
		const o = new Object3D();
		o.position.set(x, y, z);
		on.add(o);
		return o;
	};
	const hang = (
		part: 'ball' | 'bead' | 'box' | 'limb',
		on: Object3D,
		color: string,
		size: [number, number, number],
		at: [number, number, number] = [0, 0, 0],
		turn: [number, number, number] = [0, 0, 0]
	) => {
		const o = joint(on, ...at);
		o.scale.set(...size);
		o.rotation.set(...turn);
		crowd.hung.push({ part, node: o, color });
		return o;
	};
	const white = '#f6efe0';
	const beak = '#f2a03a';
	const body = joint(bird, 0, 0.72, 0);
	hang('ball', body, white, [0.36, 0.34, 0.58], [0, 0, 0], [-0.2, 0, 0]);
	hang('box', body, ink.steel, [0.3, 0.06, 0.4], [0, 0.02, -0.66], [0.15, 0, 0]);
	const neck = joint(body, 0, 0.16, 0.42);
	hang('limb', neck, white, [0.2, 0.36, 0.2], [0, 0.42, 0.14], [0.35, 0, 0]);
	const head = joint(neck, 0, 0.62, 0.16);
	hang('ball', head, white, [0.2, 0.2, 0.22]);
	hang('bead', head, '#f7d36b', [0.13, 0.1, 0.14], [0, 0.13, -0.08]);
	for (const s of [-1, 1]) {
		hang('bead', head, white, [0.05, 0.06, 0.05], [s * 0.15, 0.05, 0.1]);
		hang('bead', head, ink.dark, [0.034, 0.045, 0.03], [s * 0.175, 0.055, 0.125]);
	}
	// The long beak with its pouch, where the books ride
	hang('box', head, beak, [0.15, 0.05, 0.78], [0, -0.02, 0.52], [0.16, 0, 0]);
	hang('ball', head, '#f7bd5c', [0.12, 0.17, 0.36], [0, -0.13, 0.42], [0.16, 0, 0]);
	const parcel = joint(head, 0, -0.36, 0.5);
	const books = (on: Object3D) => {
		for (let i = 0; i < 3; i++)
			hang(
				'box',
				on,
				[ink.red, '#27597c', ink.gold][i],
				[0.4, 0.085, 0.3],
				[0, i * 0.09 - 0.09, 0],
				[0, i * 0.25 - 0.25, 0]
			);
		hang('box', on, ink.sandLight, [0.05, 0.29, 0.33]);
	};
	books(parcel);
	const wings = [-1, 1].map((s) => {
		const inner = joint(body, s * 0.26, 0.16, 0.08);
		hang('box', inner, white, [0.8, 0.07, 0.5], [s * 0.4, 0, 0]);
		const outer = joint(inner, s * 0.8, 0, 0);
		hang('box', outer, white, [0.5, 0.06, 0.38], [s * 0.24, 0, 0.03]);
		for (let i = 0; i < 3; i++)
			hang(
				'box',
				outer,
				ink.steel,
				[0.5, 0.05, 0.11],
				[s * 0.56, 0, 0.13 - i * 0.13],
				[0, s * (i - 1) * 0.16, 0]
			);
		return { inner, outer, s };
	});
	const legs = [-1, 1].map((s) => {
		const leg = joint(body, s * 0.15, -0.26, -0.02);
		hang('limb', leg, beak, [0.06, 0.28, 0.06]);
		hang('box', leg, beak, [0.2, 0.04, 0.26], [0, -0.43, 0.08]);
		return leg;
	});

	const spot = dockEnd
		.clone()
		.add(LIBRARY)
		.add(new Vector3(0.4, 0, -0.65));
	const path = (points: [number, number, number][]) =>
		new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z).add(spot)));
	const arrive = path([
		[-26, 13, -20],
		[-15, 7, -17],
		[-5, 3.4, -11],
		[-0.8, 1.3, -4.5],
		[0, 0, 0]
	]);
	const depart = path([
		[0, 0, 0],
		[1.6, 1.8, -3.6],
		[7, 5, -9],
		[17, 10, -12],
		[30, 17, -10]
	]);

	const keeper = crowd.monkey({ fur: '#a2673a', top: '#3b8f96', cap: ink.navy });
	keeper.place(spot.x - 0.95, spot.y, spot.z + 1.5, 2.6);
	const held = joint(keeper.body, 0, 0.12, 0.55);
	books(held);

	return (time: number) => {
		const t = time % ROUND;
		const landed = t >= LANDS && t < LEAVES;
		bird.visible = t < AWAY;
		const at = t < LANDS ? smooth(t / LANDS) ** 0.9 : (t - LEAVES) / (AWAY - LEAVES);
		const route = t < LANDS ? arrive : depart;
		const k = landed ? 0 : Math.min(1, Math.max(0, t < LANDS ? at : at ** 1.5));
		bird.position.copy(landed ? spot : route.getPointAt(k));
		// It lands facing the keeper, and turns away as it leaves.
		const way = route.getTangentAt(landed ? 0 : k);
		const heading = Math.atan2(way.x, way.z);
		if (t < LANDS)
			bird.rotation.set(
				-Math.max(0, k - 0.7) * 0.9,
				heading * (1 - smooth(k * 4 - 3)) - 0.5 * smooth(k * 4 - 3),
				0
			);
		else if (landed) bird.rotation.set(0, -0.5, 0);
		else bird.rotation.set(-0.15, (heading + 0.5) * smooth((t - LEAVES) * 0.9) - 0.5, 0);
		// Off stage it shrinks to nothing, because all birds and monkeys are drawn together.
		bird.scale.setScalar(t < AWAY ? 1.25 * smooth(Math.min(t, AWAY - t) * 1.2) + 0.0001 : 0.0001);

		const open = landed
			? 1 - smooth((t - LANDS) * 1.5) * (1 - smooth((t - LEAVES + 0.7) * 1.6))
			: 1;
		const beat = Math.sin(t * (t > LEAVES || (t > LANDS - 2.5 && t < LANDS + 0.6) ? 11 : 5));
		for (const { inner, outer, s } of wings) {
			inner.rotation.set(
				0,
				s * (1 - open) * 1.25,
				s * ((0.12 + beat * 0.5) * open - (1 - open) * 0.35)
			);
			outer.rotation.set(0, s * (1 - open) * 0.5, s * (Math.sin(t * 5 - 0.8) * 0.3 * open));
		}
		for (const leg of legs) leg.rotation.x = landed ? 0 : 1.1 * smooth(Math.abs(t - LANDS - 4) - 4);
		// The parcel changes hands halfway through the visit.
		const given = t > LANDS + 3;
		const bow = landed
			? smooth((t - LANDS - 1.6) * 1.2) * (1 - smooth((t - LANDS - 3.6) * 1.4))
			: 0;
		neck.rotation.x = bow * 0.75 + (landed ? Math.sin(t * 1.7) * 0.05 : 0.35);
		head.rotation.set(landed ? 0.1 : -0.25, landed && given ? Math.sin(t * 1.3) * 0.4 : 0, 0);
		parcel.scale.setScalar(given ? 0.0001 : 1);
		const holding = given && t < ROUND - 5;
		held.scale.setScalar(holding ? 1 : 0.0001);
		const wave = t < LANDS && t > 2;
		if (holding) {
			keeper.reach(0, -0.95, -0.5, 0.15);
			keeper.reach(1, -0.95, -0.5, -0.15);
		} else {
			const out = landed ? smooth((t - LANDS - 1) * 1.5) : 0;
			keeper.reach(0, -0.1 - out * 0.9, -0.3, -0.1);
			keeper.reach(
				1,
				wave ? -2.7 : -0.1 - out * 0.9,
				-0.3,
				wave ? 0.25 + Math.sin(t * 8) * 0.3 : 0.1
			);
		}
		keeper.head.rotation.set(landed ? 0 : -0.25, Math.sin(t * 0.8) * 0.2, 0);
	};
}
