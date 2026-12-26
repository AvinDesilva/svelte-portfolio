import { Object3D } from 'three';
import { Creature, type Part, type Size, type Troop } from './crowd';
import { onFace, SKULL } from './face';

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
	glasses?: boolean;
	/** Tufts of hair, as on a tamarin. */
	mane?: string;
}

/** How much bigger a monkey is drawn than it is measured below, and how high its hips are. */
const SIZE = 1.22;
const HIPS = 0.38;
/** From the hip to the ankle, and how high the ankle is when the foot is flat on the ground. */
const LEG = 0.3;
const ANKLE = HIPS - LEG;
/** Where the mouth hangs from, just under the muzzle. */
const MOUTH = 0.135;
/** Turns the tail up, to keep it off the ground when sitting low. */
const TAIL_UP = 0.7;
/** How far the legs swing when walking. */
const SWING = 0.6;
/** Ground that one turn of `stride` covers for each radian, so that a walker's feet stay where they are put. */
export const PACE = (4 * LEG * Math.sin(SWING) * SIZE) / (Math.PI * 2);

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
	private lids: Object3D;
	private jaw: Object3D;
	/** How far the eyes are shut between blinks, from 0 to 1. */
	private drowsy = 0;

	constructor(troop: Troop, look: Look) {
		super(troop);
		const { fur, face = '#f9b183', top, bib, cap } = look;
		this.root.add(this.body);
		this.body.position.y = HIPS;
		// A short round body
		this.hang('torso', this.body, top ?? fur, [1.08, 0.36, 0.95], [0, -0.05, 0]);
		this.hang('bead', this.body, bib ?? fur, [0.225, 0.13, 0.2], [0, -0.03, 0]);
		if (bib) {
			this.hang('torso', this.body, bib, [1.14, 0.16, 1.01], [0, -0.06, 0]);
			this.hang('box', this.body, bib, [0.22, 0.15, 0.05], [0, 0.15, 0.175]);
			for (const s of [-1, 1])
				this.hang('box', this.body, bib, [0.045, 0.16, 0.38], [s * 0.11, 0.24, 0]);
		} else if (!top) this.hang('dot', this.body, face, [0.15, 0.15, 0.09], [0, 0.1, 0.14]);

		// A big head: heart-shaped face in one piece, wide muzzle, open smile and very large round ears
		const { head } = this;
		head.position.y = 0.33;
		this.body.add(head);
		this.hang('skull', head, fur, SKULL.size, SKULL.at);
		this.hang('face', head, face, [1, 1, 1]);
		// The mouth hangs from the muzzle, and the eyelids from the top of the eyes, so both can shut.
		const mouth = onFace(0, 0.075);
		this.jaw = this.joint(head, 0, MOUTH, 0);
		this.hang(
			'dot',
			this.jaw,
			'#7d2230',
			[0.15, 0.075, 0.05],
			[0, 0.075 - MOUTH, mouth.at[2] - 0.02]
		);
		this.hang(
			'dot',
			this.jaw,
			'#f2849a',
			[0.1, 0.035, 0.045],
			[0, 0.04 - MOUTH, mouth.at[2] - 0.008]
		);
		this.lids = this.joint(head, 0, 0.425, 0);
		/** Lays a shape flat on the skin. */
		const lay = (part: Part, color: string, size: Size, x: number, y: number, out = 0) => {
			const { at, turn } = onFace(x, y, out);
			this.hang(part, head, color, size, at, turn);
		};
		for (const s of [-1, 1]) {
			this.hang('dot', head, fur, [0.2, 0.205, 0.06], [s * 0.46, 0.26, -0.03]);
			this.hang('ear', head, face, [0.17, 0.175, 0.06], [s * 0.465, 0.26, 0.034]);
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
		if (cap) {
			// Pushed back, so the eyes show from above
			const lean: Size = [-0.3, 0, 0];
			this.hang('dome', head, cap, [0.335, look.hard ? 0.27 : 0.24, 0.325], [0, 0.39, -0.05], lean);
			if (look.hard) this.hang('disc', head, cap, [0.36, 0.03, 0.36], [0, 0.4, -0.04], lean);
			else this.hang('box', head, cap, [0.3, 0.03, 0.18], [0, 0.49, 0.3], lean);
		} else if (look.mane) this.hang('ball', head, look.mane, [0.18, 0.13, 0.19], [0, 0.56, -0.04]);
		else {
			this.hang('dot', head, fur, [0.075, 0.13, 0.075], [0, 0.6, -0.03]);
			this.hang('dot', head, fur, [0.05, 0.09, 0.05], [0.035, 0.69, -0.04], [0, 0, -0.5]);
		}
		this.tail = this.joint(this.body, 0, 0, -0.16);
		this.hang('tail', this.tail, fur, [1.1, 1.25, 1.1]);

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
				// A limb is rounded off beyond its length, so it is made shorter to end inside the next joint.
				this.hang('limb', a, c1, [thick, long * 0.75, thick]);
				this.hang('limb', b, c2, [thick * 0.92, long * 0.75, thick * 0.92]);
				return [a, b, end];
			});
			return [0, 1, 2].map((k) => [pairs[0][k], pairs[1][k]]) as [Object3D, Object3D][];
		};
		[this.arms, this.elbows, this.hands] = joints(
			0.2,
			0.25,
			0.35,
			0.1,
			bib && top ? top : (top ?? fur),
			fur
		);
		[this.hips, this.knees, this.ankles] = joints(0.12, 0, 0.15, 0.15, bib ?? fur, bib ?? fur);
		// Long arms end in big hands, short legs in big feet.
		for (const h of this.hands) this.hang('dot', h, face, [0.105, 0.115, 0.1]);
		for (const a of this.ankles) this.hang('dot', a, face, [0.095, 0.055, 0.16], [0, -0.03, 0.06]);
		this.hang('shade', this.root, '#041a2b', [1, 1, 1], [0, 0.02, 0]);
		this.look();
		this.idle = (t, i) => {
			this.tail.rotation.y = Math.sin(t * 1.6 + i * 1.7) * 0.45;
			// A blink every few seconds, each monkey in its own time
			const blink = 1 - Math.abs(((t + i * 1.44) % (3.7 + (i % 4) * 0.6)) - 0.1) / 0.1;
			this.shut(Math.max(this.drowsy, blink));
		};
	}

	private shut(k: number) {
		// Open lids shrink to nothing, or they would show as a line above the eyes.
		if (k > 0.05) this.lids.scale.set(1, k, 1);
		else this.lids.scale.setScalar(0.0001);
	}

	/** Changes the face: how wide the mouth is open and how far the eyes are shut, both from 0 to 1. */
	look(mouth = 1, drowsy = 0) {
		this.jaw.scale.y = 0.2 + mouth * 0.8;
		this.drowsy = drowsy;
		this.shut(drowsy);
		return this;
	}

	/** Sits with the hips at `height` above the monkey's own floor, whatever its size. */
	sit(height = 0.4) {
		this.body.position.y = (height * 1.16) / SIZE + 0.04;
		for (const h of this.hips) h.rotation.x = -1.45;
		for (const k of this.knees) k.rotation.x = 1.45;
		if (height < 0.3) this.tail.rotation.x = TAIL_UP;
		return this;
	}

	/** Sits on the ground with the knees up. */
	squat() {
		this.body.position.y = 0.155;
		for (const s of [0, 1] as const) {
			this.hips[s].rotation.set(-2.1, 0, (s ? 1 : -1) * 0.3);
			this.knees[s].rotation.x = 1.9;
		}
		this.tail.rotation.x = TAIL_UP;
		return this;
	}

	reach(side: 0 | 1, arm: number, elbow: number, out = 0) {
		this.arms[side].rotation.set(arm, 0, out);
		this.elbows[side].rotation.x = elbow;
	}

	/**
	 * One moment of a walk. A foot on the ground goes back at an even speed, stays flat and carries the body,
	 * while the other one is lifted forward.
	 */
	stride(phase: number) {
		for (const s of [0, 1] as const) {
			const p = phase + s * Math.PI;
			const lift = Math.max(0, -Math.cos(p));
			// From 1 behind the body to -1 in front of it
			const along = lift ? Math.sin(p) : Math.asin(Math.sin(p)) / (Math.PI / 2);
			const hip = Math.asin(along * Math.sin(SWING));
			this.hips[s].rotation.x = hip;
			this.knees[s].rotation.x = lift;
			this.ankles[s].rotation.x = -hip - lift;
			if (!lift) this.body.position.y = ANKLE + LEG * Math.cos(hip);
		}
		this.body.rotation.z = Math.sin(phase) * 0.04;
	}

	/** Swings an arm along with the opposite leg. The elbow bends enough to keep the long arm off the ground. */
	swing(side: 0 | 1, phase: number) {
		const s = side ? 1 : -1;
		const back = Math.sin(phase) * s;
		this.reach(side, back * 0.5, -1.25 - back * 0.4, s * 0.22);
	}

	/** An open book held in both hands. */
	book(cover: string) {
		const held = new Object3D();
		held.position.set(0, 0.07, 0.52);
		held.rotation.x = 0.75;
		this.body.add(held);
		for (const s of [-1, 1]) {
			const half = new Object3D();
			half.rotation.y = s * -0.3;
			held.add(half);
			this.hang('box', half, cover, [0.21, 0.29, 0.025], [s * 0.105, 0, 0]);
			this.hang('box', half, '#fbf6e8', [0.19, 0.26, 0.03], [s * 0.105, 0, 0.012]);
			for (let i = 0; i < 3; i++)
				this.hang(
					'box',
					half,
					'#a59c86',
					[0.13, 0.012, 0.034],
					[s * 0.105, 0.07 - i * 0.06, 0.013]
				);
		}
		// On the ground the hands have to stay higher.
		const [arm, elbow] = this.body.position.y < 0.2 ? [-0.95, -0.5] : [-0.45, -0.95];
		this.reach(0, arm, elbow, 0.1);
		this.reach(1, arm, elbow, -0.1);
		this.head.rotation.x = 0.22;
		this.look(0.15);
		return held;
	}
}
