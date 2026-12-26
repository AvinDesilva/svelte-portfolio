/** Seconds to walk up to full speed, and to slow down again. */
const RAMP = 0.4;
/** How fast monkeys turn on the spot, for each second, and how fast their feet go then. */
const TURN = 2.7;
export const SHUFFLE = 6.5;

const ramp = (far: number, speed: number) => Math.min(RAMP, far / speed);
/** How many seconds it takes to walk this `far` from standing to standing. */
export const lasts = (far: number, speed: number) => far / speed + ramp(far, speed);

/** A walk of `far` from standing to standing after `time` seconds: how far it has got, and how much the feet do, from 0 to 1. */
export function walked(time: number, far: number, speed: number) {
	const soft = ramp(far, speed);
	const left = lasts(far, speed) - time;
	const part = (s: number) => (s < soft ? (speed * s * s) / soft / 2 : speed * (s - soft / 2));
	return {
		gone: left > soft ? part(time) : far - part(left),
		effort: Math.min(1, time / soft, left / soft)
	};
}

/** How many seconds it takes to turn on the spot, and how far the feet get in that, as `stride` counts it. */
export function turning(turn: number) {
	const long = Math.abs(turn) / TURN + 0.25;
	return { long, steps: Math.max(1, Math.round((long * SHUFFLE) / Math.PI)) * Math.PI };
}
/** How much the feet do after `time` seconds of a turn that takes `long`. */
export const shuffled = (time: number, long: number) =>
	Math.min(1, time / 0.2, (long - time) / 0.2) * 0.8;

/** Brings an angle between half a turn to the left and half a turn to the right. */
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
