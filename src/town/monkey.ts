import { Euler, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { ARM, Creature, type Part, type Size, type Troop, TUFT } from './crowd';
import { BUTTON } from './clothes';
import { MOUTH, onFace, SKULL } from './face';
import { openBook } from './props';

export interface Look {
	fur: string;
	face?: string;
	/** Vest, apron or shirt. Without one the monkey wears only fur. */
	top?: string;
	/** Dungarees over the shirt. */
	bib?: string;
	cap?: string;
	/** A hard hat instead of a cap. */
	hard?: boolean;
	/** A straw hat instead of a cap. */
	straw?: boolean;
	glasses?: boolean;
	/** Tufts of hair, as on a tamarin. */
	mane?: string;
	/** Left out, the monkeys of a troop take turns. */
	tail?: Tail;
}

const TAILS = ['tailHook', 'tailCoil', 'tailWave'] as const;
export type Tail = (typeof TAILS)[number];

/** How much bigger a monkey is drawn than it is measured below, and how high its hips are. */
export const SIZE = 1.22;
const HIPS = 0.38;
/** From the hip to the ankle, and how high the ankle is when the foot is flat on the ground. */
const LEG = 0.3;
const ANKLE = HIPS - LEG;
/** Turns the tail up, to keep it off the ground when sitting low. */
const TAIL_UP = 0.5;
/** How far the tail may swing to each side when nothing is in its way. */
const ASIDE: [number, number] = [-1.4, 1.4];
/** How far it sways by itself. */
const SWAY = 0.25;
/** Bend of the knees that keeps the feet clear of a stool. */
export const KNEES_OUT = 0.55;
/** How high the collar of a shirt is. */
const COLLAR = 0.33;
/** How long clothes are on a lap, as part of how long they are when standing. */
const ON_LAP = 0.62;
/** Where an ear grows from the side of the head. */
const EAR = { x: 0.3, y: 0.26 };
/** Where hair grows on the head, and where a hat sits. */
const CROWN = { hair: { x: 0, y: 0.5, z: -0.03 }, hat: { x: 0, y: 0.39, z: -0.05 } };
/** How far the legs swing when walking. */
const SWING = 0.33;
/** How far the body goes down at each step. */
const BOUNCE = 0.07;
/** How far a foot gets in front of the hips and behind them. */
const STEP = LEG * Math.sin(SWING);
/** Ground that one turn of `stride` covers for each radian, so that a walker's feet stay where they are put. */
export const PACE = (4 * STEP * SIZE) / (Math.PI * 2);

/** The length of arm that `work` is measured in. */
const WORK = 0.35;
const DOWN = new Vector3(0, -1, 0);
// Used again for every grip
const aim = new Vector3();
const pole = new Vector3();
const upper = new Vector3();
const lower = new Vector3();
const turned = new Quaternion();
const held = new Quaternion();
const angles = new Euler();
const point = new Vector3();
const tip = new Vector3();
/** The arms as `keep` found them: both arms, both elbows and both hands. */
const kept = Array.from({ length: 6 }, () => new Quaternion());
const upright = new Matrix4();

/** Where a foot is in its step: how high it is lifted, and from 1 behind the body to -1 in front of it. */
function pacing(phase: number) {
	const lift = Math.max(0, -Math.cos(phase));
	return {
		lift,
		along: lift ? Math.sin(phase) : Math.asin(Math.sin(phase)) / (Math.PI / 2)
	};
}

/** How a whole monkey is at one moment: where it is and how all of its joints are turned. */
export interface Stance {
	turns: Quaternion[];
	at: Vector3;
	facing: number;
	/** Where the body is over the feet, and how much of its length the clothes have. */
	body: Vector3;
	clothes: Vector3;
	tail: number;
	mouth: number;
	drowsy: number;
}

/** One monkey: joints that can be turned, with shapes hung on them. */
export class Monkey extends Creature {
	size = SIZE;
	body = new Object3D();
	head = new Object3D();
	tail: Object3D;
	arms: [Object3D, Object3D];
	elbows: [Object3D, Object3D];
	hands: [Object3D, Object3D];
	hips: [Object3D, Object3D];
	knees: [Object3D, Object3D];
	ankles: [Object3D, Object3D];
	/** Each turns where it grows from the head. */
	ears: [Object3D, Object3D];
	/** Holds the hair or hat, and turns where it sits on the head. */
	private crown: Object3D;
	/** Holds shirt and dungarees by the collar, so the hem can go up. */
	private clothes: Object3D;
	private shade: Object3D;
	private hat: boolean;
	private lids: Object3D;
	private jaw: Object3D;
	/** How wide the mouth is open, from 0 to 1. */
	private mouth = 0;
	/** How far the eyes are shut between blinks, from 0 to 1. */
	private drowsy = 0;
	/** How far the ears are up, from -1 to 1, and how far they have got. */
	private perk = 0;
	private perked = 0;
	/** The ears and the hair or hat hang on a spring behind the head: where that is, how fast it goes, and when that was. */
	private trail = new Vector3();
	private pull = new Vector3();
	private then = -1;
	/** Where the tail and the ears should go to be out of someone's way, and how far they have got. */
	private dodging = { tail: 0, ears: [0, 0] };
	private swung = 0;
	/** How far the body has turned from the way it faces at its work. The tail stays where it was. */
	twist = 0;
	/** How far the tail may swing to each side here. */
	private range = ASIDE;
	private folded = [0, 0];

	constructor(troop: Troop, look: Look) {
		super(troop);
		const { fur, face = '#f9b183', top, bib, cap } = look;
		this.root.add(this.body);
		this.body.position.y = HIPS;
		// A short round body
		this.clothes = this.joint(this.body, 0, COLLAR);
		if (top) this.hang('shirt', this.clothes, top, [1, 1, 0.88], [0, -COLLAR, 0]);
		else this.hang('torso', this.body, fur, [1.3, 0.36, 1.14], [0, -0.05, 0]);
		this.hang('bead', this.body, bib ?? fur, [0.27, 0.13, 0.24], [0, -0.03, 0]);
		if (bib) {
			this.hang('waist', this.clothes, bib, [1, 1, 0.88], [0, -COLLAR, 0]);
			this.hang('bib', this.clothes, bib, [1, 1, 0.88], [0, -COLLAR, 0]);
			for (const s of [-1, 1])
				this.hang(
					'bead',
					this.clothes,
					'#f0bf45',
					[0.018, 0.018, 0.012],
					[s * BUTTON.x, BUTTON.y - COLLAR, (BUTTON.z + 0.012) * 0.88]
				);
		} else if (!top) this.hang('dot', this.body, face, [0.18, 0.15, 0.108], [0, 0.1, 0.168]);

		// A big head: heart-shaped face in one piece, open smile and very large round ears
		const { head } = this;
		head.position.y = 0.33;
		head.scale.setScalar(1.05);
		this.body.add(head);
		this.hang('skull', head, fur, SKULL.size, SKULL.at);
		this.hang('face', head, face, [1, 1, 1]);
		// The mouth hangs from its upper edge, and the eyelids from the top of the eyes, so both can shut.
		this.jaw = this.joint(head, ...MOUTH.at);
		this.jaw.rotation.x = MOUTH.tilt;
		this.hang('smile', head, '#6b2420', [1, 1, 1], MOUTH.at, [MOUTH.tilt, 0, 0]);
		this.hang('mouth', this.jaw, '#7d2230', [1, 1, 1]);
		this.hang('tongue', this.jaw, '#f2849a', [1, 1, 1]);
		this.lids = this.joint(head, 0, 0.425, 0);
		/** Lays a shape flat on the skin. */
		const lay = (part: Part, color: string, size: Size, x: number, y: number, out = 0) => {
			const { at, turn } = onFace(x, y, out);
			this.hang(part, head, color, size, at, turn);
		};
		this.ears = [this.joint(head, -EAR.x, EAR.y), this.joint(head, EAR.x, EAR.y)];
		for (const s of [-1, 1]) {
			const ear = this.ears[s < 0 ? 0 : 1];
			this.hang('dot', ear, fur, [0.2, 0.205, 0.06], [s * 0.16, 0, -0.03]);
			this.hang('ear', ear, face, [0.17, 0.175, 0.06], [s * 0.165, 0, 0.034]);
			// Tall brown eyes with a spark of light
			lay('dot', '#6e4413', [0.062, 0.095, 0.018], s * 0.118, 0.325);
			lay('dot', '#2b1807', [0.038, 0.062, 0.014], s * 0.112, 0.31, 0.009);
			lay('dot', '#fff6e6', [0.017, 0.022, 0.008], s * 0.112 + 0.02, 0.345, 0.02);
			const lid = onFace(s * 0.118, 0.325);
			lid.at[1] -= 0.425;
			this.hang('dot', this.lids, face, [0.074, 0.108, 0.042], lid.at, lid.turn);
			const lash = onFace(s * 0.118, 0.32, 0.04);
			lash.at[1] -= 0.425;
			this.hang('brow', this.lids, '#3a2208', [0.05, 0.04, 0.05], lash.at, [
				lash.turn[0],
				lash.turn[1],
				Math.PI
			]);
			if (!cap) lay('brow', '#6e4413', [0.042, 0.04, 0.05], s * 0.125, 0.44, 0.002);
			if (look.glasses) lay('ring', '#f0bf45', [0.092, 0.105, 0.06], s * 0.115, 0.32, 0.03);
			if (look.mane) this.hang('bead', head, look.mane, [0.12, 0.17, 0.12], [s * 0.27, 0.1, -0.04]);
		}
		this.hat = !!cap;
		const { x, y, z } = CROWN[cap ? 'hat' : 'hair'];
		const crown = (this.crown = this.joint(head, x, y, z));
		if (cap) {
			// Pushed back, so the eyes show from above
			const lean: Size = [-0.27, 0, 0];
			if (look.straw) {
				this.hang('dome', crown, cap, [0.335, 0.27, 0.325], [0, 0, 0], lean);
				this.hang('disc', crown, cap, [0.38, 0.03, 0.38], [0, 0.01, 0.01], lean);
			} else this.hang(look.hard ? 'hardHat' : 'cap', crown, cap, [1, 1, 1], [0, 0, 0], lean);
		} else if (look.mane) this.hang('ball', crown, look.mane, [0.18, 0.13, 0.19], [0, 0.06, -0.01]);
		else {
			this.hang('dot', crown, fur, [0.075, 0.13, 0.075], [0, 0.1, 0]);
			this.hang('dot', crown, fur, [0.05, 0.09, 0.05], [0.035, 0.19, -0.01], [0, 0, -0.5]);
		}
		this.tail = this.joint(this.body, 0, 0, -0.19);
		this.tail.scale.setScalar(1.15);
		const shape = look.tail ?? TAILS[(troop.animals.length + 2) % TAILS.length];
		const long: Size = [1.1, 1.25, 1.1];
		this.hang(shape, this.tail, fur, long);
		if (shape === 'tailWave')
			this.hang(
				'dot',
				this.tail,
				look.mane ?? fur,
				[0.09, 0.13, 0.09],
				[0, TUFT[0] * long[1], TUFT[1] * long[2]],
				[-0.8, 0, 0]
			);

		const joints = (w: number, y: number, long: number, thick: number, c1: string, c2: string) => {
			const pairs = [-1, 1].map((s) => {
				const a = new Object3D();
				const b = new Object3D();
				const end = new Object3D();
				a.position.set(s * w, y, 0);
				b.position.y = end.position.y = -long;
				this.body.add(a);
				a.add(b);
				b.add(end);
				if (long === ARM) {
					this.hang('arm', a, c1, [1, 1, 1]);
					this.hang('arm', b, c2, [0.92, 1, 0.92]);
				} else {
					// A limb is rounded off beyond its length, so it is made shorter to end inside the next joint.
					this.hang('limb', a, c1, [thick, long * 0.75, thick]);
					this.hang('limb', b, c2, [thick * 0.92, long * 0.75, thick * 0.92]);
				}
				return [a, b, end];
			});
			return [0, 1, 2].map((k) => [pairs[0][k], pairs[1][k]]) as [Object3D, Object3D][];
		};
		[this.arms, this.elbows, this.hands] = joints(0.22, 0.25, ARM, 0.1, fur, fur);
		if (top) for (const a of this.arms) this.hang('sleeve', a, top, [1, 1, 1]);
		[this.hips, this.knees, this.ankles] = joints(0.12, 0, 0.15, 0.15, bib ?? fur, bib ?? fur);
		// Long arms end in big hands, short legs in big feet.
		for (const h of this.hands) this.hang('dot', h, face, [0.105, 0.115, 0.1]);
		for (const a of this.ankles) this.hang('dot', a, face, [0.095, 0.055, 0.16], [0, -0.03, 0.06]);
		this.shade = this.joint(this.root, 0, 0.02, 0);
		this.hang('shade', this.shade, '#041a2b', [1, 1, 1]);
		this.rest();
		this.look();
		this.idle = (t, i) => {
			const near = 1 - Math.exp(-Math.max(0, Math.min(0.1, t - this.then)) * 5);
			const [low, high] = this.range;
			const still = Math.min(SWAY, (high - low) / 2);
			const aside = Math.max(low + still, Math.min(high - still, this.dodging.tail));
			this.swung += (aside - this.swung) * near;
			for (const k of [0, 1] as const)
				this.folded[k] += (this.dodging.ears[k] - this.folded[k]) * near;
			const sway = Math.sin(t * 1.6 + i * 1.7) * still * (1 - Math.abs(this.swung) * 0.6);
			this.tail.rotation.y = Math.max(-1.8, Math.min(1.8, this.swung + sway - this.twist));
			// A blink every few seconds, each monkey in its own time
			const blink = 1 - Math.abs(((t + i * 1.44) % (3.7 + (i % 4) * 0.6)) - 0.1) / 0.1;
			this.shut(Math.max(this.drowsy, blink));
			this.flop(t, i);
		};
	}

	private shut(k: number) {
		// Open lids shrink to nothing, or they would show as a line above the eyes.
		if (k > 0.05) this.lids.scale.set(1, k, 1);
		else this.lids.scale.setScalar(0.0001);
	}

	/** Moves the ears and the hair or hat: they follow the mood, bounce after the head and twitch now and then. */
	private flop(t: number, i: number) {
		const dt = t - this.then;
		this.then = t;
		const { trail, pull } = this;
		const now = aim.setFromMatrixPosition(this.head.matrixWorld);
		if (dt < 0 || dt > 0.25 || trail.distanceToSquared(now) > 0.25) {
			// Starts at rest, also after a jump
			trail.copy(now);
			pull.set(0, 0, 0);
			this.perked = this.perk;
		} else {
			this.perked += (this.perk - this.perked) * (1 - Math.exp(-dt * 7));
			const steps = Math.ceil(dt / 0.017);
			const h = steps && dt / steps;
			for (let k = 0; k < steps; k++) {
				pull.addScaledVector(point.copy(now).sub(trail), 190 * h).multiplyScalar(Math.exp(-9 * h));
				trail.addScaledVector(pull, h);
			}
		}
		const behind = point
			.copy(trail)
			.sub(now)
			.applyQuaternion(
				turned.setFromRotationMatrix(upright.extractRotation(this.head.matrixWorld)).invert()
			);
		const limit = (x: number, most: number) => Math.max(-most, Math.min(most, x));
		const bounce = limit(behind.y * 4, 0.45);
		const swept = limit(behind.z * 2.5, 0.35);
		// One quick flick every few seconds, now of the one ear and then of the other
		const beat = 4.3 + (i % 5) * 0.7;
		const at = t + i * 2.13;
		const since = at % beat;
		const flick = since < 0.45 ? Math.sin(since * 42) * (1 - since / 0.45) * 0.24 : 0;
		const which = Math.floor(at / beat) % 2;
		for (const k of [0, 1] as const) {
			const s = k ? 1 : -1;
			const up = this.perked * 0.42 + bounce + (which === k ? flick : 0);
			this.ears[k].rotation.set(
				0,
				s * (Math.min(0, this.perked) * -0.35 - swept + this.folded[k] * 1.25),
				s * up
			);
		}
		const { crown, hat } = this;
		const side = limit(behind.x * 2.5, 0.35) + flick * (which ? 1 : -1) * 0.5;
		if (hat) {
			// A hat sits loose: it hops off the head a little and rocks
			crown.position.y = CROWN.hat.y + Math.max(0, bounce * 0.13 + this.perked * 0.02);
			crown.rotation.set(swept * 0.3 - this.perked * 0.05, 0, -side * 0.35);
		} else {
			// Hair is soft: it stretches, bends after the head, stands up with the ears and lies back with them
			const tall = 1 + bounce * 0.7 + this.perked * 0.15;
			crown.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall));
			crown.rotation.set(swept * 1.4 + Math.min(0, this.perked) * 0.5, 0, -side * 1.4);
		}
	}

	/**
	 * Changes the expression: how wide the mouth is open and how far the eyes are shut, both from 0 to 1, and
	 * the ears, from -1 for hanging down to 1 for pricked up.
	 */
	look(mouth = 0, drowsy = 0, ears = 0) {
		this.perk = ears;
		this.mouth = mouth;
		// Shut, only the smile is left.
		if (mouth > 0.04) this.jaw.scale.set(1, mouth, 1);
		else this.jaw.scale.setScalar(0.0001);
		this.drowsy = drowsy;
		this.shut(drowsy);
		return this;
	}

	/** Sits with the hips at `height` above the monkey's own floor, whatever its size. */
	sit(height = 0.4) {
		this.lap();
		this.body.position.y = (height * 1.16) / SIZE + 0.04;
		for (const h of this.hips) h.rotation.x = -1.45;
		// Feet out in front of the seat, or legs flat when there is no height for them to hang
		for (const k of this.knees) k.rotation.x = height < 0.15 ? 0.1 : KNEES_OUT;
		for (const a of this.ankles) a.rotation.x = height < 0.15 ? 0 : 0.45;
		if (height < 0.3) this.tail.rotation.x = TAIL_UP;
		return this;
	}

	/** Sits on the ground with the knees up. */
	squat() {
		this.lap();
		this.body.position.y = 0.155;
		for (const s of [0, 1] as const) {
			this.hips[s].rotation.set(-2.1, 0, (s ? 1 : -1) * 0.3);
			this.knees[s].rotation.x = 1.9;
		}
		this.tail.rotation.x = TAIL_UP;
		return this;
	}

	/**
	 * Makes room for someone close by. The tail swings away from `side`, which is how far to the right behind it that
	 * one is, and each ear folds back by its part of `ears`, from 0 to 1.
	 */
	dodge(side: number | null, ears: [number, number]) {
		if (side === null) this.dodging.tail = 0;
		// Not back and forth for someone right behind
		else if (Math.abs(side) > 0.12 || !this.dodging.tail)
			this.dodging.tail = side > 0 ? 1.15 : -1.15;
		this.dodging.ears = ears;
	}

	/** Holds the tail `up` higher and swings it only between two angles, to keep it off what stands around. */
	curl(up: number, low = ASIDE[0], high = ASIDE[1]) {
		this.tail.rotation.x += up;
		this.range = [low, high];
		return this;
	}

	/** Stands still with nothing to do, whatever it did before. */
	stand() {
		for (const o of this.turning()) o.rotation.set(0, 0, 0);
		this.root.rotation.set(0, 0, 0);
		this.body.position.set(0, HIPS, 0);
		this.clothes.scale.setScalar(1);
		this.tail.rotation.x = 0;
		this.range = ASIDE;
		this.rest();
		return this.look();
	}

	/** The joints that a pose turns. The tail, ears and hair move by themselves. */
	private turning() {
		const { body, head, arms, elbows, hands, hips, knees, ankles } = this;
		return [body, head, ...arms, ...elbows, ...hands, ...hips, ...knees, ...ankles];
	}

	/** How it is right now, to `ease` away from. */
	stance(): Stance {
		return {
			turns: this.turning().map((o) => o.quaternion.clone()),
			at: this.root.position.clone(),
			facing: this.root.rotation.y,
			body: this.body.position.clone(),
			clothes: this.clothes.scale.clone(),
			tail: this.tail.rotation.x,
			mouth: this.mouth,
			drowsy: this.drowsy
		};
	}

	/** Puts the whole body between an earlier stance, at 0, and the pose it has now, at 1. */
	ease(from: Stance, k: number) {
		const { root, body, clothes, tail } = this;
		const back = 1 - k;
		this.turning().forEach((o, i) => o.quaternion.slerp(from.turns[i], back));
		root.position.lerp(from.at, back);
		// The short way round
		const turn = from.facing - root.rotation.y;
		root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * back;
		body.position.lerp(from.body, back);
		clothes.scale.lerp(from.clothes, back);
		tail.rotation.x += (from.tail - tail.rotation.x) * back;
		const { mouth, drowsy, perk } = this;
		this.look(mouth + (from.mouth - mouth) * back, drowsy + (from.drowsy - drowsy) * back, perk);
	}

	reach(side: 0 | 1, arm: number, elbow: number, out = 0) {
		this.arms[side].rotation.set(arm, 0, out);
		this.elbows[side].rotation.set(elbow, 0, 0);
	}

	/**
	 * Puts a hand on a point, seen from the body, and bends the elbow to fit. The elbow points outwards
	 * and a little down, or towards `bend`.
	 */
	grab(side: 0 | 1, x: number, y: number, z: number, bend: Size = [side ? 1 : -1, -0.5, -0.3]) {
		const from = this.arms[side].position;
		const way = aim.set(x, y, z).sub(from);
		const far = Math.min(way.length(), ARM * 1.99);
		way.normalize();
		const out = pole
			.set(...bend)
			.addScaledVector(way, -pole.dot(way))
			.normalize();
		const half = far / 2;
		const off = Math.sqrt(ARM * ARM - half * half);
		upper.copy(way).multiplyScalar(half).addScaledVector(out, off).normalize();
		lower.copy(way).multiplyScalar(half).addScaledVector(out, -off).normalize();
		const arm = this.arms[side].quaternion.setFromUnitVectors(DOWN, upper);
		this.elbows[side].quaternion
			.setFromUnitVectors(DOWN, lower)
			.premultiply(turned.copy(arm).invert());
	}

	/**
	 * Holds a hand at its work. The angles are those of `reach`, but for an arm of the length that the benches,
	 * tools and tables were laid out for. The longer arm bends to put the hand on the same spot, turned the same way.
	 */
	work(side: 0 | 1, arm: number, elbow: number, out = 0) {
		const tool = held.setFromEuler(angles.set(arm, 0, out));
		const spot = point.set(0, -WORK, 0).applyQuaternion(tool);
		tool.multiply(turned.setFromEuler(angles.set(elbow, 0, 0)));
		spot.add(aim.set(0, -WORK, 0).applyQuaternion(tool));
		this.grab(side, (side ? 0.2 : -0.2) + spot.x, 0.25 + spot.y, spot.z);
		this.hands[side].quaternion
			.copy(this.arms[side].quaternion)
			.multiply(this.elbows[side].quaternion)
			.invert()
			.multiply(tool);
	}

	/**
	 * One moment of a walk. A foot on the ground goes back at an even speed, stays flat and carries the body,
	 * while the other one is lifted forward.
	 */
	stride(phase: number) {
		const height = HIPS - BOUNCE * Math.sin(phase) ** 2;
		this.body.position.y = height;
		for (const s of [0, 1] as const) {
			const p = phase + s * Math.PI;
			const { lift, along } = pacing(p);
			// The knee bends as much as it takes to put the ankle there
			const back = along * STEP;
			const down = height - ANKLE - lift * 0.05;
			const lean = Math.atan2(back, down);
			const bend = Math.acos(Math.min(1, Math.hypot(back, down) / LEG));
			this.hips[s].rotation.x = lean - bend;
			this.knees[s].rotation.x = bend * 2;
			this.ankles[s].rotation.x = -lean - bend;
		}
		this.body.rotation.z = Math.sin(phase) * 0.022;
	}

	/** Swings an arm along with the opposite leg. The elbow bends back, to keep the long arm off the ground. */
	swing(side: 0 | 1, phase: number) {
		const s = side ? 1 : -1;
		const back = Math.sin(phase) * s;
		this.grab(side, s * 0.36, -0.1 + back * 0.02, 0.13 - back * 0.19, [s * 0.6, 0, -1]);
	}

	/**
	 * Holds a stick that reaches `long` below the hand. `foot` is how far in front its tip is, `lift` how high above
	 * the ground, and `hand` how far in front the hand is. The body leans forward by `lean`. Comes after `stride`.
	 */
	stick(side: 0 | 1, foot: number, lift: number, hand: number, long: number, lean = 0) {
		const { body, head, hips } = this;
		body.rotation.x = lean;
		// The head and the legs stay as they were
		head.rotation.x -= lean;
		for (const h of hips) h.rotation.x -= lean;
		const x = side ? 0.42 : -0.42;
		const up = Math.sqrt(long * long - (foot - hand) ** 2);
		// From the ground's directions to those of the body
		turned.copy(body.quaternion).invert();
		const way = tip
			.set(0, -up, foot - hand)
			.normalize()
			.applyQuaternion(turned);
		point
			.set(x, 0.012 + lift + up, hand)
			.sub(body.position)
			.applyQuaternion(turned);
		this.grab(side, point.x, point.y, point.z);
		this.level(side).multiply(turned.setFromUnitVectors(DOWN, way));
	}

	/** Upper arms down along the body, and the hands in front on the ground, as the arms are too long to hang. */
	rest() {
		for (const s of [0, 1] as const)
			this.grab(s, s ? 0.38 : -0.38, -0.265, 0.33, [s ? 0.3 : -0.3, -0.5, -0.75]);
	}

	/** Lets the hem lie on the lap, or the legs would go through it. */
	private lap() {
		this.clothes.scale.set(1.04, ON_LAP, 1.04);
	}

	/** Takes away the shadow under the feet, for a monkey that isn't on the ground. */
	aloft() {
		this.shade.scale.setScalar(0.0001);
		return this;
	}

	/**
	 * Hangs its whole weight from one straight arm, `long` below where it was placed on, with the body tipped by `lean`.
	 * `held` moves to the hand, for what it hangs from.
	 */
	dangle(side: 0 | 1, long: number, lean: number, held: Object3D) {
		const { body, root } = this;
		const s = side ? 1 : -1;
		// Under the hand as far as the head allows, and the head makes room
		body.rotation.set(lean, 0, s * 0.35);
		this.head.rotation.set(0.12 - lean * 0.5, 0, s * 0.2);
		// Past the front of the ear
		const hand = tip
			.set(s * 0.46, 0.74, 0.6)
			.setLength(ARM * 1.985)
			.add(this.arms[side].position);
		this.grab(side, hand.x, hand.y, hand.z);
		held.position.copy(hand).applyQuaternion(body.quaternion).add(body.position);
		root.position.copy(held.position).multiplyScalar(-this.size);
		root.position.y -= long;
	}

	/** Remembers how the arms are now. Pose them again and call `mix` to go from the one to the other. */
	keep() {
		for (const s of [0, 1] as const) {
			kept[s].copy(this.arms[s].quaternion);
			kept[s + 2].copy(this.elbows[s].quaternion);
			kept[s + 4].copy(this.hands[s].quaternion);
		}
	}

	/** Puts the arms between the pose from `keep`, at 0, and the one they have now, at 1. */
	mix(k: number) {
		for (const s of [0, 1] as const) {
			this.arms[s].quaternion.slerp(kept[s], 1 - k);
			this.elbows[s].quaternion.slerp(kept[s + 2], 1 - k);
			this.hands[s].quaternion.slerp(kept[s + 4], 1 - k);
		}
	}

	/** Turns a hand the way the body faces, whatever its arm does. */
	level(side: 0 | 1) {
		return this.hands[side].quaternion
			.copy(this.arms[side].quaternion)
			.multiply(this.elbows[side].quaternion)
			.invert();
	}

	/** Puts a banana upright in the right hand, for `eat`. */
	snack() {
		this.banana(this.hands[1], 0.18, [0, 0.13, 0], [0, -Math.PI / 2, Math.PI / 2]);
	}

	/** Brings that banana from the lap to the mouth, as `bite` goes from 0 to 1. */
	eat(bite: number) {
		this.grab(1, 0.22 - bite * 0.2, 0.05 + bite * 0.12, 0.42 + bite * 0.02);
		this.level(1);
	}

	/** An open book of its own that it always holds. */
	book(cover: string) {
		const held = this.joint(this.body);
		openBook(this.troop, held, cover);
		this.holdBook();
		return held;
	}

	/** Takes an open book by its sides, with the pages towards the face. */
	holdBook() {
		this.grab(0, -0.24, 0.05, 0.5);
		this.grab(1, 0.24, 0.05, 0.5);
		this.head.rotation.x = 0.22;
	}
}
