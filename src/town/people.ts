import {
	BoxGeometry,
	BufferGeometry,
	CapsuleGeometry,
	CatmullRomCurve3,
	Color,
	CylinderGeometry,
	DynamicDrawUsage,
	Group,
	InstancedMesh,
	Material,
	MeshBasicMaterial,
	Object3D,
	SphereGeometry,
	TorusGeometry,
	TubeGeometry,
	Vector3
} from 'three';

const shapes = {
	ball: () => new SphereGeometry(1, 12, 9),
	dome: () => new SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI * 0.52),
	torso: () => new CylinderGeometry(0.17, 0.23, 1, 10).translate(0, 0.5, 0),
	limb: () => new CapsuleGeometry(0.5, 1, 2, 7).translate(0, -0.5, 0),
	box: () => new BoxGeometry(1, 1, 1),
	disc: () => new CylinderGeometry(1, 1, 1, 12),
	ring: () => new TorusGeometry(1, 0.2, 5, 12),
	banana: () => new TorusGeometry(1, 0.3, 5, 7, 2.1),
	tail: () =>
		new TubeGeometry(
			new CatmullRomCurve3(
				[
					[0, 0, 0],
					[0, -0.16, -0.22],
					[0, -0.08, -0.5],
					[0, 0.2, -0.62],
					[0, 0.44, -0.5],
					[0, 0.44, -0.33],
					[0, 0.32, -0.34]
				].map((p) => new Vector3(...p))
			),
			16,
			0.042,
			5
		)
} satisfies Record<string, () => BufferGeometry>;

type Part = keyof typeof shapes;
type Size = [number, number, number];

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

/** One monkey: joints that can be turned, with shapes hung on them. */
export class Monkey {
	root = new Object3D();
	body = new Object3D();
	head = new Object3D();
	tail: Object3D;
	arms: [Object3D, Object3D];
	elbows: [Object3D, Object3D];
	hands: [Object3D, Object3D];
	hips: [Object3D, Object3D];
	knees: [Object3D, Object3D];

	constructor(
		private crowd: Crowd,
		look: Look
	) {
		const { fur, face = '#e0b184', top, bib, cap } = look;
		this.root.scale.setScalar(1.16);
		this.root.add(this.body);
		this.body.position.y = 0.54;
		this.hang('torso', this.body, top ?? fur, [1, 0.52, 0.86], [0, -0.05, 0]);
		if (bib) {
			this.hang('torso', this.body, bib, [1.06, 0.24, 0.92], [0, -0.07, 0]);
			this.hang('box', this.body, bib, [0.22, 0.2, 0.05], [0, 0.24, 0.155]);
			for (const s of [-1, 1])
				this.hang('box', this.body, bib, [0.045, 0.2, 0.36], [s * 0.1, 0.37, 0]);
		} else if (top) this.hang('ball', this.body, face, [0.085, 0.17, 0.05], [0, 0.22, 0.14]);
		else this.hang('ball', this.body, face, [0.14, 0.19, 0.08], [0, 0.17, 0.12]);

		this.head.position.y = 0.52;
		this.body.add(this.head);
		this.hang('ball', this.head, fur, [0.235, 0.225, 0.22], [0, 0.17, 0]);
		for (const s of [-1, 1]) {
			this.hang('ball', this.head, fur, [0.095, 0.105, 0.05], [s * 0.25, 0.18, -0.01]);
			this.hang('ball', this.head, face, [0.06, 0.07, 0.035], [s * 0.255, 0.18, 0.025]);
			this.hang('ball', this.head, face, [0.1, 0.105, 0.05], [s * 0.075, 0.2, 0.185]);
			this.hang('ball', this.head, '#15191d', [0.028, 0.036, 0.02], [s * 0.078, 0.205, 0.232]);
			if (look.glasses)
				this.hang('ring', this.head, '#f0bf45', [0.065, 0.065, 0.05], [s * 0.08, 0.205, 0.24]);
			if (look.mane)
				this.hang('ball', this.head, look.mane, [0.1, 0.14, 0.1], [s * 0.19, 0.07, -0.02]);
		}
		this.hang('ball', this.head, face, [0.135, 0.095, 0.1], [0, 0.09, 0.175]);
		this.hang('box', this.head, '#5a3527', [0.1, 0.012, 0.02], [0, 0.065, 0.268]);
		if (look.mane) this.hang('ball', this.head, look.mane, [0.13, 0.1, 0.14], [0, 0.38, -0.03]);
		if (cap) {
			this.hang('dome', this.head, cap, [0.245, look.hard ? 0.22 : 0.19, 0.24], [0, 0.23, -0.01]);
			if (look.hard) this.hang('disc', this.head, cap, [0.27, 0.025, 0.28], [0, 0.235, 0.02]);
			else this.hang('box', this.head, cap, [0.26, 0.025, 0.2], [0, 0.25, 0.27]);
		}
		this.tail = this.hang('tail', this.body, fur, [1, 1, 1], [0, 0.03, -0.14]);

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
				this.hang('limb', a, c1, [thick, long, thick]);
				this.hang('limb', b, c2, [thick * 0.92, long, thick * 0.92]);
				return [a, b, end];
			});
			return [0, 1, 2].map((k) => [pairs[0][k], pairs[1][k]]) as [Object3D, Object3D][];
		};
		[this.arms, this.elbows, this.hands] = joints(
			0.21,
			0.4,
			0.265,
			0.105,
			bib && top ? top : fur,
			fur
		);
		[this.hips, this.knees] = joints(0.105, 0, 0.23, 0.14, bib ?? fur, bib ?? fur);
		for (const h of this.hands) this.hang('ball', h, face, [0.062, 0.07, 0.062]);
		for (const k of this.knees) this.hang('ball', k, face, [0.075, 0.05, 0.13], [0, -0.26, 0.05]);
		crowd.scene.add(this.root);
		crowd.all.push(this);
	}

	/** Hangs a shape on a joint, so it moves with it. */
	hang(
		part: Part,
		on: Object3D,
		color: string,
		size: Size,
		at: Size = [0, 0, 0],
		turn: Size = [0, 0, 0]
	) {
		const o = new Object3D();
		o.scale.set(...size);
		o.position.set(...at);
		o.rotation.set(...turn);
		on.add(o);
		this.crowd.hung.push({ part, node: o, color });
		return o;
	}

	place(x: number, y: number, z: number, ry = 0) {
		this.root.position.set(x, y, z);
		this.root.rotation.y = ry;
		return this;
	}

	/** Sits with the hips at `height` above the monkey's own floor. */
	sit(height = 0.4) {
		this.body.position.y = height;
		for (const h of this.hips) h.rotation.x = -1.45;
		for (const k of this.knees) k.rotation.x = 1.45;
		return this;
	}

	/** Sits on the ground with the knees up. */
	squat() {
		this.body.position.y = 0.12;
		for (const s of [0, 1] as const) {
			this.hips[s].rotation.set(-2.1, 0, (s ? 1 : -1) * 0.3);
			this.knees[s].rotation.x = 1.9;
		}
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
		this.body.position.y = 0.54 + Math.abs(Math.cos(phase)) * 0.04;
		this.body.rotation.z = Math.sin(phase) * 0.06;
	}

	/** An open book held in both hands. */
	book(cover: string) {
		const held = new Object3D();
		held.position.set(0, 0.2, 0.42);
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
		this.reach(0, -0.6, -0.95, 0.1);
		this.reach(1, -0.6, -0.95, -0.1);
		this.head.rotation.x = 0.3;
		return held;
	}
}

/** Draws every monkey together: one draw for each kind of shape, however many there are. */
export class Crowd {
	scene = new Group();
	all: Monkey[] = [];
	hung: { part: Part; node: Object3D; color: string }[] = [];
	private drawn: { mesh: InstancedMesh; nodes: Object3D[] }[] = [];

	monkey(look: Look) {
		return new Monkey(this, look);
	}

	/** Adds a loose shape that moves by itself, such as a puff of smoke. */
	loose(part: Part, color: string) {
		const o = new Object3D();
		this.scene.add(o);
		this.hung.push({ part, node: o, color });
		return o;
	}

	build(material: Material) {
		const out = new Group();
		// A soft round shadow under each monkey is far cheaper than drawing real ones on every frame.
		const shade = new InstancedMesh(
			new CylinderGeometry(0.3, 0.3, 0.004, 14),
			new MeshBasicMaterial({
				color: '#041a2b',
				transparent: true,
				opacity: 0.32,
				depthWrite: false
			}),
			this.all.length
		);
		const spots = this.all.map((m) => {
			const o = new Object3D();
			o.position.y = 0.02;
			m.root.add(o);
			return o;
		});
		this.drawn.push({ mesh: shade, nodes: spots });
		for (const part of Object.keys(shapes) as Part[]) {
			const list = this.hung.filter((h) => h.part === part);
			if (!list.length) continue;
			const mesh = new InstancedMesh(shapes[part](), material, list.length);
			list.forEach((h, i) => mesh.setColorAt(i, new Color(h.color)));
			this.drawn.push({ mesh, nodes: list.map((h) => h.node) });
		}
		for (const { mesh } of this.drawn) {
			mesh.instanceMatrix.setUsage(DynamicDrawUsage);
			mesh.frustumCulled = false;
			out.add(mesh);
		}
		return out;
	}

	update(t: number) {
		this.all.forEach((m, i) => (m.tail.rotation.y = Math.sin(t * 1.6 + i * 1.7) * 0.45));
		this.scene.updateMatrixWorld(true);
		for (const { mesh, nodes } of this.drawn) {
			nodes.forEach((n, i) => mesh.setMatrixAt(i, n.matrixWorld));
			mesh.instanceMatrix.needsUpdate = true;
		}
	}
}
