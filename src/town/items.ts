import { Euler, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { ENDS, PEEL } from './banana';
import type { Size, Troop } from './crowd';
import { smooth } from './ease';
import { ink } from './kit';
import { SIZE, type Monkey } from './monkey';

/** Seconds to get from one place to another, or from one hand to another. */
const REACH = 0.6;

/** Something that hangs on one thing after another, and moves over bit by bit instead of jumping. */
export class Thing {
	/** Its shapes hang on this. */
	readonly node = new Object3D();
	/** Where it was when it was last moved over, seen from what it hangs on since, and when that was. */
	private from = { at: new Vector3(), turn: new Quaternion(), size: new Vector3(), t: -Infinity };

	/** Hangs it on something else without moving it. */
	protected hang(on: Object3D, t: number) {
		const { node, from } = this;
		from.t = t;
		if (t > -Infinity) {
			node.updateWorldMatrix(true, false);
			on.updateWorldMatrix(true, false);
			new Matrix4()
				.copy(on.matrixWorld)
				.invert()
				.multiply(node.matrixWorld)
				.decompose(from.at, from.turn, from.size);
		}
		on.add(node);
	}

	/** Brings it a part of the way back to where it came from, as long as it hasn't arrived. */
	ease(t: number) {
		const { node, from } = this;
		const k = (t - from.t) / REACH;
		if (k >= 1) return;
		const back = 1 - smooth(k);
		node.position.lerp(from.at, back);
		node.quaternion.slerp(from.turn, back);
		node.scale.lerp(from.size, back);
	}
}

/** Where something lies on an island, and how it is turned there. */
export interface Lying {
	at: Size;
	turn: Size;
}

/** Something that monkeys carry around and give to each other. It is one object that changes hands. */
export class Item extends Thing {
	/** Who has it in the left hand. */
	holder: Monkey | null = null;
	/** Where it lies while nobody has it. */
	lies: Lying;
	/** How much of it is left, from 1 to 0. */
	left = 1;

	constructor(
		private troop: Troop,
		readonly kind: 'banana' | 'book',
		/** Where it comes from, and goes back to. */
		readonly home: Lying,
		cover: string = ink.red
	) {
		super();
		this.lies = home;
		troop.node.add(this.node);
		// Everything is above the hand that holds it
		if (kind === 'banana') {
			const [at, turn]: Size[] = [
				[0, 0.13, 0],
				[0, -Math.PI / 2, Math.PI / 2]
			];
			troop.hang('banana', this.node, PEEL, [0.18, 0.18, 0.18], at, turn);
			troop.hang('bananaEnds', this.node, ENDS, [0.18, 0.18, 0.18], at, turn);
		} else {
			troop.hang('box', this.node, cover, [0.21, 0.29, 0.06], [0, 0.14, 0.03]);
			troop.hang('box', this.node, '#fbf6e8', [0.2, 0.3, 0.044], [0.012, 0.14, 0.03]);
			troop.hang('box', this.node, ink.gold, [0.1, 0.07, 0.064], [0, 0.18, 0.03]);
		}
		this.move(0);
	}

	/** Puts it into someone's left hand. */
	give(who: Monkey, t: number) {
		this.holder = who;
		this.hang(who.hands[0], t);
	}

	/** Lays it down. */
	lay(where: Lying, t: number) {
		this.holder = null;
		this.lies = where;
		this.hang(this.troop.node, t);
	}

	/** Another one comes up from below, where nobody sees it. */
	renew(t: number) {
		const [x, y, z] = this.home.at;
		this.left = 1;
		this.troop.node.add(this.node);
		this.node.position.set(x, y - 0.3, z);
		this.node.rotation.set(...this.home.turn);
		this.node.scale.setScalar(SIZE);
		this.lay(this.home, t);
	}

	/** One moment of it. `lit` goes from 0 to 1 once everything has risen. */
	move(t: number, lit = 1) {
		const { node, holder, lies, left } = this;
		if (holder) {
			node.position.set(0, 0, 0);
			node.quaternion.identity();
			node.scale.setScalar(1);
		} else {
			node.position.set(...lies.at);
			node.quaternion.setFromEuler(new Euler(...lies.turn));
			node.scale.setScalar(SIZE);
		}
		this.ease(t);
		node.scale.multiplyScalar(Math.max(0.0001, left * lit));
	}
}
