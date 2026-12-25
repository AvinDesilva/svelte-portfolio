import {
	BoxGeometry,
	BufferAttribute,
	BufferGeometry,
	Color,
	CylinderGeometry,
	Euler,
	IcosahedronGeometry,
	Matrix3,
	Matrix4,
	Mesh,
	Quaternion,
	TorusGeometry,
	Vector3,
	type Material
} from 'three';

type Turn = [number, number, number];
export type Point = [number, number, number];

const cache = new Map<string, BufferGeometry>();
function shape(key: string, make: () => BufferGeometry) {
	let g = cache.get(key);
	if (!g) {
		g = make();
		if (g.index) g = g.toNonIndexed();
		cache.set(key, g);
	}
	return g;
}

const v = new Vector3();
const one = new Vector3(1, 1, 1);
const unit = new BoxGeometry(1, 1, 1).toNonIndexed();

/**
 * Collects many small shapes and turns them into one mesh with a colour per corner,
 * so a whole room costs the graphics card a single draw.
 */
export class Batch {
	private pos: number[] = [];
	private norm: number[] = [];
	private col: number[] = [];
	private base = new Matrix4();

	constructor(x = 0, y = 0, z = 0) {
		this.base.makeTranslation(x, y, z);
	}

	/** Runs `make` with everything it adds moved to a spot, turned and scaled, such as one piece of furniture. */
	at(x: number, y: number, z: number, ry: number, make: () => void, size = 1) {
		const before = this.base.clone();
		this.base
			.multiply(new Matrix4().makeRotationY(ry).setPosition(x, y, z))
			.scale(new Vector3(size, size, size));
		make();
		this.base = before;
		return this;
	}

	/** `low` is an optional second colour that the shape fades to at its foot. */
	add(
		geo: BufferGeometry,
		color: string,
		x = 0,
		y = 0,
		z = 0,
		turn: Turn = [0, 0, 0],
		size: Vector3 = one,
		low?: string
	) {
		const g = geo.index ? geo.toNonIndexed() : geo;
		const m = new Matrix4()
			.compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(...turn)), size)
			.premultiply(this.base);
		const nm = new Matrix3().getNormalMatrix(m);
		const p = g.attributes.position;
		const n = g.attributes.normal;
		const top = new Color(color);
		const foot = new Color(low ?? color);
		if (low) g.computeBoundingBox();
		const from = low ? g.boundingBox!.min.y : 0;
		const span = low ? g.boundingBox!.max.y - from || 1 : 1;
		const c = new Color();
		for (let i = 0; i < p.count; i++) {
			c.copy(top);
			if (low) c.lerpColors(foot, top, (p.getY(i) - from) / span);
			v.fromBufferAttribute(p, i).applyMatrix4(m);
			this.pos.push(v.x, v.y, v.z);
			v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
			this.norm.push(v.x, v.y, v.z);
			this.col.push(c.r, c.g, c.b);
		}
		return this;
	}

	/** A flat four-cornered patch, listed anticlockwise as seen from its front. */
	quad(a: Point, b: Point, c: Point, d: Point, color: string, low?: string) {
		const g = new BufferGeometry();
		g.setAttribute(
			'position',
			new BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3)
		);
		g.computeVertexNormals();
		return this.add(g, color, 0, 0, 0, [0, 0, 0], one, low);
	}

	/** A box standing on `y`. */
	box(
		w: number,
		h: number,
		d: number,
		color: string,
		x: number,
		y: number,
		z: number,
		turn?: Turn
	) {
		return this.add(unit, color, x, y + h / 2, z, turn, new Vector3(w, h, d));
	}

	/** A cylinder, cone or prism standing on `y`. */
	cyl(
		top: number,
		bottom: number,
		h: number,
		color: string,
		x: number,
		y: number,
		z: number,
		sides = 12,
		turn?: Turn,
		low?: string
	) {
		const g = shape(
			`c${top},${bottom},${sides}`,
			() => new CylinderGeometry(top, bottom, 1, sides)
		);
		return this.add(g, color, x, y + h / 2, z, turn, new Vector3(1, h, 1), low);
	}

	ball(r: number, color: string, x: number, y: number, z: number, detail = 2, low?: string) {
		const g = shape(`b${detail}`, () => new IcosahedronGeometry(1, detail));
		return this.add(g, color, x, y, z, [0, 0, 0], new Vector3(r, r, r), low);
	}

	ring(
		r: number,
		thick: number,
		color: string,
		x: number,
		y: number,
		z: number,
		turn?: Turn,
		arc = 7
	) {
		const g = shape(
			`r${r},${thick},${arc}`,
			() => new TorusGeometry(r, thick, 5, 10, Math.min(arc, Math.PI * 2))
		);
		return this.add(g, color, x, y, z, turn);
	}

	/** A straight pole or rope from one point to another. */
	rod(from: Point, to: Point, thick: number, color: string, sides = 5, end = thick) {
		const a = new Vector3(...from);
		const way = new Vector3(...to).sub(a);
		const long = way.length();
		const turn = new Euler().setFromQuaternion(
			new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize())
		);
		const g = shape(`c${end},${thick},${sides}`, () => new CylinderGeometry(end, thick, 1, sides));
		a.addScaledVector(way, 0.5);
		return this.add(g, color, a.x, a.y, a.z, [turn.x, turn.y, turn.z], new Vector3(1, long, 1));
	}

	build(material: Material, shadows = true) {
		const g = new BufferGeometry();
		g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
		// Directions and colours are packed small: a phone has half as much to load and read.
		const count = this.pos.length / 3;
		const normals = new Int8Array(count * 4);
		const colors = new Uint16Array(count * 4).fill(65535);
		for (let i = 0; i < count; i++)
			for (let k = 0; k < 3; k++) {
				normals[i * 4 + k] = Math.round(this.norm[i * 3 + k] * 127);
				colors[i * 4 + k] = Math.round(Math.min(1, this.col[i * 3 + k]) * 65535);
			}
		g.setAttribute('normal', new BufferAttribute(normals, 4, true));
		g.setAttribute('color', new BufferAttribute(colors, 4, true));
		this.pos = this.norm = this.col = [];
		const mesh = new Mesh(g, material);
		mesh.castShadow = mesh.receiveShadow = shadows;
		return mesh;
	}
}

/** Random numbers that come out the same on every visit. */
export function seeded(seed: number) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export const ink = {
	// The island: moonlit blues, with earth and sand to warm them
	grass: '#10b4d2',
	grassLight: '#36cfe4',
	grassDark: '#0b94bf',
	rim: '#117a9c',
	rimEdge: '#0a4f78',
	rock: '#0a3a56',
	rockDeep: '#052339',
	earth: '#5a4517',
	sand: '#b3a262',
	sandLight: '#cbbb7c',
	river: '#0b5688',
	foam: '#38d3ee',
	white: '#dff6fb',
	// Leaves
	leaf: '#0a7d68',
	leafLight: '#17a27c',
	leafDark: '#06504f',
	lime: '#5fae5a',
	bark: '#5a4632',
	barkDark: '#3a2f2a',
	fruit: '#f2a72e',
	flower: '#ff7a5c',
	stone: '#3f7f8c',
	stoneDark: '#2a6072',
	// Rooms
	wall: '#d2ccc0',
	wood: '#a8633a',
	woodTop: '#c47a48',
	woodDark: '#6f3b22',
	woodDeep: '#4f2a1a',
	woodLight: '#e6b272',
	bamboo: '#c9a95c',
	grain: '#8c4e2c',
	steel: '#3d566b',
	steelLight: '#5f7f96',
	orange: '#ef9a34',
	red: '#c93a3f',
	navy: '#27405c',
	paper: '#f7efd9',
	gold: '#f0bf45',
	dark: '#1b2a35'
};
