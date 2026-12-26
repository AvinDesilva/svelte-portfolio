import {
	BoxGeometry,
	BufferGeometry,
	CapsuleGeometry,
	CatmullRomCurve3,
	Color,
	CylinderGeometry,
	DynamicDrawUsage,
	Euler,
	Frustum,
	Group,
	InstancedMesh,
	LatheGeometry,
	Material,
	Matrix4,
	MeshBasicMaterial,
	Object3D,
	Quaternion,
	Sphere,
	SphereGeometry,
	TorusGeometry,
	TubeGeometry,
	Vector2,
	Vector3,
	type Camera
} from 'three';
import { bananaShape, ENDS, PEEL } from './banana';
import { faceShape, mouthShape } from './face';

/** Length of a monkey's upper arm, and of its lower one. */
export const ARM = 0.44;

/** End of the wavy tail: how high, and how far forward. */
export const TUFT: [number, number] = [0.6, -0.78];
/** A tail through these points, each given as how high and how far forward it is. */
const tail = (parts: number, points: [number, number][]) =>
	new TubeGeometry(
		new CatmullRomCurve3(points.map(([y, z]) => new Vector3(0, y, z))),
		parts,
		0.042,
		5
	);

/** Something round, by how wide it is at each height. Listed from the top down. */
const lathe = (sides: number, outline: [wide: number, high: number][]) =>
	new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y)).reverse(), sides);

const shapes = {
	ball: () => new SphereGeometry(1, 13, 9),
	/** A coarser ball, for small things. */
	bead: () => new SphereGeometry(1, 8, 6),
	/** A finer ball, for what is seen up close. */
	dot: () => new SphereGeometry(1, 14, 10),
	skull: () => new SphereGeometry(1, 26, 18),
	face: faceShape,
	mouth: () => mouthShape(),
	tongue: () => mouthShape('tongue'),
	smile: () => mouthShape('smile'),
	/** The inside of an ear: a round rim, a hollow and a soft bump in the middle. */
	ear: () =>
		new LatheGeometry(
			[
				[1, -0.4],
				[1, 0.1],
				[0.94, 0.5],
				[0.82, 0.66],
				[0.7, 0.5],
				[0.58, 0.12],
				[0.44, 0],
				[0.28, 0.16],
				[0.12, 0.3],
				[0, 0.32]
			].map(([x, y]) => new Vector2(x, y)),
			24
		).rotateX(Math.PI / 2),
	dome: () => new SphereGeometry(1, 20, 7, 0, Math.PI * 2, 0, Math.PI * 0.52),
	torso: () => new CylinderGeometry(0.17, 0.23, 1, 10).translate(0, 0.5, 0),
	limb: () => new CapsuleGeometry(0.5, 1, 2, 7).translate(0, -0.5, 0),
	/** A shirt with a collar and a loose hem. */
	shirt: () =>
		lathe(16, [
			[0.13, 0.33],
			[0.165, 0.35],
			[0.19, 0.325],
			[0.178, 0.3],
			[0.226, 0.262],
			[0.262, 0.12],
			[0.3, -0.03],
			[0.322, -0.085],
			[0.3, -0.095],
			[0.27, -0.05]
		]),
	/** The seat of dungarees, all around and just outside a shirt. */
	waist: () =>
		lathe(16, [
			[0.25, 0.115],
			[0.284, 0.11],
			[0.322, -0.03],
			[0.345, -0.1],
			[0.27, -0.11]
		]),
	/** A short sleeve, wide and open at the end, so the arm comes out of it. */
	sleeve: () =>
		lathe(12, [
			[0, 0.075],
			[0.05, 0.06],
			[0.076, 0.01],
			[0.086, -0.1],
			[0.108, -0.23],
			[0.096, -0.24],
			[0.066, -0.17]
		]),
	/** Half an arm, from one joint to the next, with ends as round as it is thick. */
	arm: () => new CapsuleGeometry(0.05, ARM, 3, 8).translate(0, -ARM / 2, 0),
	box: () => new BoxGeometry(1, 1, 1),
	disc: () => new CylinderGeometry(1, 1, 1, 12),
	ring: () => new TorusGeometry(1, 0.2, 5, 14),
	brow: () => new TorusGeometry(1, 0.22, 4, 6, 2.2).rotateZ(0.47),
	/** Something small that shines. */
	spark: () => new BoxGeometry(1, 1, 1),
	/** The soft round shadow under an animal, far cheaper than a real one on every frame. */
	shade: () => new CylinderGeometry(0.3, 0.3, 0.004, 14),
	banana: () => bananaShape('peel'),
	bananaEnds: () => bananaShape('ends'),
	/** Up and forward again at the end, like a question mark. */
	tailHook: () =>
		tail(16, [
			[0, 0],
			[-0.16, -0.25],
			[-0.1, -0.58],
			[0.13, -0.78],
			[0.36, -0.74],
			[0.41, -0.57],
			[0.29, -0.52]
		]),
	/** Rolled up into a coil. */
	tailCoil: () =>
		tail(34, [
			[0, 0],
			[-0.12, -0.16],
			[-0.11, -0.37],
			...Array.from({ length: 13 }, (_, i): [number, number] => {
				const [turn, out] = [0.5 + i * 0.75, 0.25 - i * 0.0155];
				return [0.2 - Math.cos(turn) * out, -0.55 - Math.sin(turn) * out];
			})
		]),
	/** A long wave that ends pointing up and away. It has a tuft at `TUFT`. */
	tailWave: () =>
		tail(18, [
			[0, 0],
			[-0.13, -0.18],
			[-0.09, -0.42],
			[0.08, -0.57],
			[0.25, -0.53],
			[0.4, -0.5],
			[0.53, -0.61],
			TUFT
		])
} satisfies Record<string, () => BufferGeometry>;

export type Part = keyof typeof shapes;
export type Size = [number, number, number];

/** A shape that hangs on a joint and never moves on it, so its place there is worked out only once. */
interface Hung {
	on: Object3D;
	at: Matrix4;
	color: Color;
}

/** Writes `a` times `b` into `to`, for matrices that only move, turn and scale. */
function place(to: Float32Array, i: number, a: number[], b: number[]) {
	for (let c = 0; c < 4; c++) {
		const x = b[c * 4];
		const y = b[c * 4 + 1];
		const z = b[c * 4 + 2];
		const o = i * 16 + c * 4;
		const last = c === 3 ? 1 : 0;
		to[o] = a[0] * x + a[4] * y + a[8] * z + a[12] * last;
		to[o + 1] = a[1] * x + a[5] * y + a[9] * z + a[13] * last;
		to[o + 2] = a[2] * x + a[6] * y + a[10] * z + a[14] * last;
		to[o + 3] = last;
	}
}

/** Animals that belong to one place. While that is off screen they neither move nor get drawn. */
export class Troop {
	node = new Group();
	animals: Creature[] = [];
	hung: [Part, Hung][] = [];
	/** Moves this troop to time `t`. `lit` goes from 0 to 1 once everything has risen. */
	act: (t: number, lit: number) => void = () => {};

	/** `reach` is how far from `at` they get. Without it they are always drawn. */
	constructor(
		at = new Vector3(),
		private reach = Infinity
	) {
		this.node.position.copy(at);
	}

	/** Hangs a shape on a joint, so it moves with it. */
	hang(part: Part, on: Object3D, color: string, size: Size, at: Size, turn: Size) {
		const m = new Matrix4().compose(
			new Vector3(...at),
			new Quaternion().setFromEuler(new Euler(...turn)),
			new Vector3(...size)
		);
		this.hung.push([part, { on, at: m, color: new Color(color) }]);
	}

	/** Adds a shape that moves by itself, such as a puff of smoke, and returns the joint it hangs on. */
	loose(part: Part, color: string, size: Size = [1, 1, 1]) {
		const o = new Object3D();
		this.node.add(o);
		this.hang(part, o, color, size, [0, 0, 0], [0, 0, 0]);
		return o;
	}

	seen(view: Frustum) {
		return (
			this.reach === Infinity || view.intersectsSphere(new Sphere(this.node.position, this.reach))
		);
	}
}

/** Anything alive: joints that can be turned, with shapes hung on them. */
export class Creature {
	root = new Object3D();
	/** How big it is drawn. */
	size = 1;
	/** Called on every frame, for what it always does. */
	idle?: (t: number, i: number) => void;

	constructor(protected troop: Troop) {
		troop.node.add(this.root);
		troop.animals.push(this);
	}

	/** Adds a joint to another one, that can be moved, turned and scaled. */
	joint(on: Object3D, x = 0, y = 0, z = 0) {
		const o = new Object3D();
		o.position.set(x, y, z);
		on.add(o);
		return o;
	}

	/** Hangs a shape on a joint. To move the shape by itself, give it a joint of its own. */
	hang(
		part: Part,
		on: Object3D,
		color: string,
		size: Size,
		at: Size = [0, 0, 0],
		turn: Size = [0, 0, 0]
	) {
		this.troop.hang(part, on, color, size, at, turn);
	}

	/** Hangs a banana on a joint, about twice `size` long. Unturned, it lies on its back with its middle at `at`. */
	banana(on: Object3D, size: number, at: Size, turn?: Size) {
		this.hang('banana', on, PEEL, [size, size, size], at, turn);
		this.hang('bananaEnds', on, ENDS, [size, size, size], at, turn);
	}

	place(x: number, y: number, z: number, ry = 0) {
		this.root.position.set(x, y, z);
		this.root.rotation.y = ry;
		return this;
	}
}

/**
 * Draws all animals together: one draw for each kind of shape, however many animals there are.
 * A new animal made of these shapes costs no extra draw.
 */
export class Crowd {
	private scene = new Group();
	private troops: Troop[] = [];
	private shown: Troop[] = [];
	private drawn: { mesh: InstancedMesh; part: Part; list: Hung[] }[] = [];
	private view = new Frustum();
	private lens = new Matrix4();

	/** Adds a troop. All troops have to be there before `build`. */
	add(troop: Troop) {
		this.troops.push(troop);
		this.scene.add(troop.node);
		return troop;
	}

	build(material: Material) {
		const out = new Group();
		const special: Partial<Record<Part, Material>> = {
			shade: new MeshBasicMaterial({ transparent: true, opacity: 0.32, depthWrite: false }),
			spark: new MeshBasicMaterial()
		};
		for (const part of Object.keys(shapes) as Part[]) {
			const count = this.troops.reduce((n, t) => n + t.hung.filter(([p]) => p === part).length, 0);
			if (!count) continue;
			const mesh = new InstancedMesh(shapes[part](), special[part] ?? material, count);
			mesh.setColorAt(0, new Color());
			mesh.instanceMatrix.setUsage(DynamicDrawUsage);
			mesh.frustumCulled = false;
			out.add(mesh);
			this.drawn.push({ mesh, part, list: [] });
		}
		return out;
	}

	/** Lines up the shapes of the troops that are on screen. Needed only when that changes. */
	private gather(shown: Troop[]) {
		this.shown = shown;
		for (const d of this.drawn) {
			d.list = shown.flatMap((t) => t.hung.filter(([p]) => p === d.part).map(([, h]) => h));
			d.list.forEach((h, i) => d.mesh.setColorAt(i, h.color));
			d.mesh.instanceColor!.needsUpdate = true;
			d.mesh.count = d.list.length;
			d.mesh.instanceMatrix.clearUpdateRanges();
			d.mesh.instanceMatrix.addUpdateRange(0, d.list.length * 16);
		}
	}

	/** Lets every animal pop up, a little after one another. `pop` gives the size from 0 to 1 for each. */
	rise(pop: (i: number) => number) {
		let i = 0;
		for (const t of this.troops)
			for (const a of t.animals) a.root.scale.setScalar(a.size * pop(i++));
	}

	update(t: number, lit: number, camera: Camera) {
		this.view.setFromProjectionMatrix(
			this.lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
		);
		const shown = this.troops.filter((one) => one.seen(this.view));
		if (shown.length !== this.shown.length || shown.some((one, i) => one !== this.shown[i]))
			this.gather(shown);
		for (const one of shown) {
			one.act(t, lit);
			one.animals.forEach((a, i) => a.idle?.(t, i));
			one.node.updateMatrixWorld(true);
		}
		for (const { mesh, list } of this.drawn) {
			const to = mesh.instanceMatrix.array as Float32Array;
			for (let i = 0; i < list.length; i++)
				place(to, i, list[i].on.matrixWorld.elements, list[i].at.elements);
			mesh.instanceMatrix.needsUpdate = true;
		}
	}
}
