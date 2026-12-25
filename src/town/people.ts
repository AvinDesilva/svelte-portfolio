import {
	BoxGeometry,
	BufferGeometry,
	CapsuleGeometry,
	Color,
	CylinderGeometry,
	Group,
	InstancedMesh,
	Material,
	Object3D,
	SphereGeometry
} from 'three';

type Part = 'ball' | 'dome' | 'torso' | 'limb' | 'box' | 'disc';

const shapes: Record<Part, () => BufferGeometry> = {
	ball: () => new SphereGeometry(1, 14, 10),
	dome: () => new SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.56),
	torso: () => new CylinderGeometry(0.15, 0.2, 1, 12).translate(0, 0.5, 0),
	limb: () => new CapsuleGeometry(0.5, 1, 3, 8).translate(0, -0.5, 0),
	box: () => new BoxGeometry(1, 1, 1),
	disc: () => new CylinderGeometry(1, 1, 1, 14)
};

export interface Look {
	skin: string;
	hair: string;
	top: string;
	legs: string;
	helmet?: string;
	/** Long hair behind the head. */
	long?: boolean;
	monkey?: boolean;
}

/** One small person: joints that can be turned, with shapes hung on them. */
export class Person {
	root = new Object3D();
	body = new Object3D();
	head = new Object3D();
	arms: [Object3D, Object3D];
	elbows: [Object3D, Object3D];
	hands: [Object3D, Object3D];
	hips: [Object3D, Object3D];
	knees: [Object3D, Object3D];

	constructor(
		private crowd: Crowd,
		look: Look
	) {
		const { skin, hair, top, legs } = look;
		this.root.scale.setScalar(1.12);
		this.root.add(this.body);
		this.body.position.y = 0.72;
		this.hang('torso', this.body, top, [1, 0.55, 0.8], [0, -0.04, 0]);
		this.head.position.y = 0.58;
		this.body.add(this.head);
		this.hang('ball', this.head, skin, [0.17, 0.19, 0.17], [0, 0.13, 0]);
		if (look.monkey) {
			this.hang('dome', this.head, hair, [0.2, 0.21, 0.2], [0, 0.14, -0.03]);
			this.hang('ball', this.head, skin, [0.11, 0.08, 0.09], [0, 0.07, 0.13]);
			for (const s of [-1, 1])
				this.hang('ball', this.head, skin, [0.075, 0.09, 0.04], [s * 0.2, 0.16, 0]);
		} else if (look.helmet) {
			this.hang('dome', this.head, look.helmet, [0.2, 0.19, 0.21], [0, 0.18, 0]);
			this.hang('disc', this.head, look.helmet, [0.2, 0.025, 0.25], [0, 0.18, 0.05]);
		} else {
			this.hang('dome', this.head, hair, [0.19, 0.2, 0.19], [0, 0.16, -0.025]);
			if (look.long) this.hang('box', this.head, hair, [0.3, 0.32, 0.1], [0, 0.03, -0.14]);
		}
		const joints = (
			w: number,
			y: number,
			upper: number,
			lower: number,
			thick: number,
			c1: string,
			c2: string
		) => {
			const pairs = [-1, 1].map((s) => {
				const a = new Object3D();
				const b = new Object3D();
				const end = new Object3D();
				a.position.set(s * w, y, 0);
				b.position.y = -upper;
				end.position.y = -lower;
				this.body.add(a);
				a.add(b);
				b.add(end);
				this.hang('limb', a, c1, [thick, upper, thick]);
				this.hang('limb', b, c2, [thick * 0.9, lower, thick * 0.9]);
				return [a, b, end];
			});
			return [0, 1, 2].map((k) => [pairs[0][k], pairs[1][k]]) as [
				[Object3D, Object3D],
				[Object3D, Object3D],
				[Object3D, Object3D]
			];
		};
		[this.arms, this.elbows, this.hands] = joints(0.2, 0.44, 0.24, 0.24, 0.1, top, skin);
		[this.hips, this.knees] = joints(0.09, 0, 0.34, 0.34, 0.13, legs, legs);
		for (const k of this.knees)
			this.hang('box', k, look.monkey ? hair : ink, [0.12, 0.08, 0.22], [0, -0.35, 0.04]);
		crowd.scene.add(this.root);
		crowd.people.push(this);
	}

	/** Hangs a shape on a joint, so it moves with it. */
	hang(
		part: Part,
		on: Object3D,
		color: string,
		size: [number, number, number],
		at: [number, number, number] = [0, 0, 0]
	) {
		const o = new Object3D();
		o.scale.set(...size);
		o.position.set(...at);
		on.add(o);
		this.crowd.hung.push({ part, node: o, color });
		return o;
	}

	place(x: number, y: number, z: number, ry = 0) {
		this.root.position.set(x, y, z);
		this.root.rotation.y = ry;
		return this;
	}

	/** Sits with the hips at `height` above the person's own floor. */
	sit(height = 0.45) {
		this.body.position.y = height;
		for (const h of this.hips) h.rotation.x = -Math.PI / 2;
		for (const k of this.knees) k.rotation.x = Math.PI / 2;
		return this;
	}

	reach(side: 0 | 1, arm: number, elbow: number, out = 0) {
		this.arms[side].rotation.set(arm, 0, out);
		this.elbows[side].rotation.x = elbow;
	}

	stride(phase: number, amount = 0.55) {
		for (const s of [0, 1] as const) {
			const swing = Math.sin(phase + s * Math.PI);
			this.hips[s].rotation.x = swing * amount;
			this.knees[s].rotation.x = Math.max(0, -Math.cos(phase + s * Math.PI)) * amount;
		}
		this.body.position.y = 0.72 + Math.abs(Math.cos(phase)) * 0.03;
	}

	/** An open book held in both hands. */
	book(cover: string) {
		const held = new Object3D();
		held.position.set(0, 0.24, 0.36);
		held.rotation.x = 0.75;
		this.body.add(held);
		for (const s of [-1, 1]) {
			const half = new Object3D();
			half.rotation.y = s * -0.3;
			held.add(half);
			this.hang('box', half, cover, [0.2, 0.28, 0.025], [s * 0.1, 0, 0]);
			this.hang('box', half, '#fbf6e8', [0.18, 0.25, 0.03], [s * 0.1, 0, 0.012]);
		}
		this.reach(0, -0.55, -1.05, 0.12);
		this.reach(1, -0.55, -1.05, -0.12);
		this.head.rotation.x = 0.32;
		return held;
	}
}

const ink = '#2b3336';

/** Draws everyone together: one draw for each kind of shape, however many people there are. */
export class Crowd {
	scene = new Group();
	people: Person[] = [];
	hung: { part: Part; node: Object3D; color: string }[] = [];
	private drawn: { mesh: InstancedMesh; nodes: Object3D[] }[] = [];

	person(look: Look) {
		return new Person(this, look);
	}

	build(material: Material) {
		const out = new Group();
		for (const part of Object.keys(shapes) as Part[]) {
			const list = this.hung.filter((h) => h.part === part);
			if (!list.length) continue;
			const mesh = new InstancedMesh(shapes[part](), material, list.length);
			list.forEach((h, i) => mesh.setColorAt(i, new Color(h.color)));
			mesh.castShadow = true;
			mesh.receiveShadow = part !== 'ball';
			mesh.frustumCulled = false;
			out.add(mesh);
			this.drawn.push({ mesh, nodes: list.map((h) => h.node) });
		}
		return out;
	}

	update() {
		this.scene.updateMatrixWorld(true);
		for (const { mesh, nodes } of this.drawn) {
			nodes.forEach((n, i) => mesh.setMatrixAt(i, n.matrixWorld));
			mesh.instanceMatrix.needsUpdate = true;
		}
	}
}
