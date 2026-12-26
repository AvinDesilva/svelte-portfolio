import { Vector3, type Object3D } from 'three';
import type { Creature } from './crowd';
import { ink } from './kit';

const quarter = Math.PI / 2;
const ACROSS: [number, number, number] = [0, quarter, 0];

/** How far the spout leans from upright, and where its mouth is, seen from the hand. */
const LEAN = 0.75;
const MOUTH = new Vector3(0, -0.1, 0.39);

const SIDEWAYS = new Vector3(1, 0, 0);

/** A red steel toolbox that hangs from the hand by its handle. */
export function toolbox(who: Creature, hand: Object3D) {
	who.hang('box', hand, ink.red, [0.17, 0.13, 0.38], [0, -0.215, 0]);
	who.hang('box', hand, '#a32c33', [0.186, 0.035, 0.396], [0, -0.14, 0]);
	who.hang('box', hand, ink.red, [0.11, 0.035, 0.34], [0, -0.108, 0]);
	who.hang('box', hand, ink.dark, [0.178, 0.022, 0.388], [0, -0.275, 0]);
	// Only the upper half of the ring shows, as a handle
	who.hang('ring', hand, ink.steelLight, [0.115, 0.1, 0.08], [0, -0.1, 0], ACROSS);
	for (const s of [-1, 1])
		who.hang('box', hand, ink.gold, [0.2, 0.055, 0.034], [0, -0.15, s * 0.11]);
}

/**
 * A watering can that hangs from the hand by its handle, with its spout forward. Call what it returns on every frame,
 * with how far the can is tipped and where the hand is on `body`: from half way on, water runs out.
 */
export function wateringCan(who: Creature, hand: Object3D, body: Object3D) {
	const can = who.joint(hand);
	const tin = '#bcd6dc';
	who.hang('torso', can, tin, [0.66, 0.21, 0.66], [0, -0.36, 0]);
	for (const [r, y] of [
		[0.126, -0.15],
		[0.168, -0.35]
	])
		who.hang('disc', can, ink.steel, [r, 0.022, r], [0, y, 0]);
	who.hang('ring', can, ink.steel, [0.105, 0.15, 0.085], [0, -0.15, 0], ACROSS);
	const long = 0.34;
	const [up, out] = [Math.cos(LEAN), Math.sin(LEAN)];
	who.hang(
		'disc',
		can,
		tin,
		[0.026, long, 0.026],
		[0, MOUTH.y - (up * long) / 2, MOUTH.z - (out * long) / 2],
		[LEAN, 0, 0]
	);
	who.hang('dome', can, ink.gold, [0.058, 0.035, 0.058], MOUTH.toArray(), [LEAN, 0, 0]);

	const drops = Array.from({ length: 6 }, (_, i) => {
		const drop = who.joint(body);
		who.hang('bead', drop, '#8fe3f5', [0.011, 0.026, 0.011]);
		return { drop, from: i / 6, side: ((i % 3) - 1) * 0.03 };
	});
	const from = new Vector3();
	return (t: number, tip: number, at: Vector3) => {
		can.rotation.x = tip;
		from.copy(MOUTH).applyAxisAngle(SIDEWAYS, tip).add(at);
		const flow = Math.min(1, Math.max(0, tip * 4 - 1.4));
		for (const { drop, from: start, side } of drops) {
			const k = (t * 1.9 + start) % 1;
			drop.position.set(
				from.x + side * (1 + k),
				from.y - k * 0.06 - k * k * 0.3,
				from.z + k * 0.13
			);
			drop.scale.setScalar(Math.max(0.0001, flow));
		}
	};
}
