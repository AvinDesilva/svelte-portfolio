import {
	BoxGeometry,
	BufferAttribute,
	BufferGeometry,
	Color,
	CylinderGeometry,
	Euler,
	IcosahedronGeometry,
	Matrix4,
	Mesh,
	Quaternion,
	Vector3,
	type Material
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Turn = [number, number, number];

/**
 * Collects many small shapes and turns them into one mesh with a colour per corner,
 * so a whole building costs the graphics card a single draw.
 */
export class Batch {
	private parts: BufferGeometry[] = [];

	/** `x`, `y` and `z` are added to every shape's position. */
	constructor(
		private x = 0,
		private y = 0,
		private z = 0
	) {}

	add(geo: BufferGeometry, color: string, x = 0, y = 0, z = 0, turn: Turn = [0, 0, 0]) {
		const g = geo.index ? geo.toNonIndexed() : geo.clone();
		g.applyMatrix4(
			new Matrix4().compose(
				new Vector3(this.x + x, this.y + y, this.z + z),
				new Quaternion().setFromEuler(new Euler(...turn)),
				new Vector3(1, 1, 1)
			)
		);
		for (const name of Object.keys(g.attributes)) {
			if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
		}
		g.clearGroups();
		const c = new Color(color);
		const n = g.attributes.position.count;
		const colors = new Float32Array(n * 3);
		for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
		g.setAttribute('color', new BufferAttribute(colors, 3));
		this.parts.push(g);
		return this;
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
		return this.add(new BoxGeometry(w, h, d), color, x, y + h / 2, z, turn);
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
		sides = 16,
		turn?: Turn
	) {
		return this.add(new CylinderGeometry(top, bottom, h, sides), color, x, y + h / 2, z, turn);
	}

	ball(r: number, color: string, x: number, y: number, z: number, detail = 3) {
		return this.add(new IcosahedronGeometry(r, detail), color, x, y, z);
	}

	build(material: Material, shadows = true) {
		const mesh = new Mesh(mergeGeometries(this.parts), material);
		mesh.castShadow = mesh.receiveShadow = shadows;
		for (const p of this.parts) p.dispose();
		this.parts = [];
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
	grass: '#3d5a45',
	grassLight: '#4c6e50',
	soil: '#8a6a4f',
	soilDark: '#6d5140',
	path: '#c2a27c',
	water: '#7fd0c7',
	leaf: '#5f9150',
	leafLight: '#7aa85c',
	rock: '#54804a',
	rockLight: '#6b9657',
	wall: '#f4f2ee',
	wallShade: '#dcdad6',
	orange: '#f39a2d',
	red: '#cf3f3a',
	navy: '#2c4468',
	wood: '#b98552',
	woodDark: '#80583a',
	woodLight: '#dcb27c',
	metal: '#8d98a0',
	dark: '#2b3336',
	paper: '#fbf6e8',
	gold: '#efc044'
};
