import { BufferAttribute, BufferGeometry } from 'three';

type Point = [x: number, y: number, z: number];

/** Joins sheets of points into one shape. Each is a list of rows, seen from outside with the rows going up. */
function sheets(...all: Point[][][]) {
	const at: number[] = [];
	const index: number[] = [];
	for (const rows of all) {
		const first = at.length / 3;
		const wide = rows[0].length;
		for (const row of rows) for (const p of row) at.push(...p);
		for (let j = 0; j < rows.length - 1; j++)
			for (let i = 0; i < wide - 1; i++) {
				const p = first + j * wide + i;
				index.push(p, p + 1, p + wide, p + 1, p + wide + 1, p + wide);
			}
	}
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
	g.setIndex(index);
	g.computeVertexNormals();
	return g;
}

const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);

/** Half the size of a cap to each side, up, and to the front and back. */
const [WIDE, HIGH, DEEP] = [0.335, 0.245, 0.325];

/** A baseball cap: six panels with a button on top, and a long bill that curves down at the sides. */
export function cap() {
	const crown = steps(7).map((v) =>
		steps(24).map((u, i): Point => {
			const turn = u * Math.PI * 2;
			const up = v * 1.5 - 0.04;
			// Every fourth line is a seam
			const out = Math.cos(up) * (i % 4 ? 1 : 0.975);
			return [Math.sin(turn) * out * WIDE, Math.sin(up) * HIGH, Math.cos(turn) * out * DEEP];
		})
	);
	const button = steps(3).map((v) =>
		steps(8).map((u): Point => {
			const r = 0.04 * Math.cos((v * Math.PI) / 2);
			const turn = u * Math.PI * 2;
			return [Math.sin(turn) * r, HIGH - 0.006 + v * 0.022, Math.cos(turn) * r];
		})
	);
	/** From under the bill, around its edge, to the top of it. */
	const bill = [0, 0.5, 0.92, 1, 1, 0.92, 0.5, 0].map((out, j) =>
		steps(14).map((u): Point => {
			const side = u * 2 - 1;
			const turn = side * 1.12;
			const long = 0.215 * Math.cos((side * Math.PI) / 2) ** 0.55;
			const x = Math.sin(turn) * WIDE * (0.97 - out * 0.06);
			const z = Math.cos(turn) * DEEP * 0.97 + long * out;
			const y = 0.012 - 0.6 * x * x * (0.4 + out) - out * out * 0.035;
			return [x, y + (j < 4 ? -0.011 : 0.011) * (out === 1 ? 0.5 : 1), z];
		})
	);
	return sheets(crown, button, bill);
}

/** A hard hat: a high ridge from front to back, a lower one on each side with dents between, and a brim. */
export function hardHat() {
	/** How far the shell stands out at each place from the middle to the side. */
	const half: [aside: number, out: number][] = [
		[0, 0.11],
		[0.1, 0.105],
		[0.15, 0],
		[0.24, -0.035],
		[0.33, 0],
		[0.37, 0.06],
		[0.47, 0.06],
		[0.52, 0],
		[0.68, 0],
		[0.84, 0],
		[0.95, 0],
		[1, 0]
	];
	const across = [
		...half
			.slice(1)
			.map(([x, out]) => [-x, out])
			.reverse(),
		...half
	];
	const [wide, high, deep] = [0.34, 0.262, 0.33];
	const shell = across.map(([x, out]) =>
		steps(18).map((v): Point => {
			const turn = v * Math.PI;
			// The ridges run out before they get to the brim
			const rise = Math.min(1, Math.max(0, Math.sin(turn) * 2.2 - 0.35));
			const r = Math.sqrt(1 - x * x) + out * rise;
			return [x * wide, Math.sin(turn) * r * high, -Math.cos(turn) * r * deep];
		})
	);
	const brim = [
		[0, -0.014],
		[1, -0.012],
		[1.12, 0],
		[1, 0.014],
		[0, 0.02]
	].map(([out, y]) =>
		steps(28).map((u): Point => {
			const turn = u * Math.PI * 2;
			// Longer in front, as a peak
			const more = 0.032 + 0.085 * Math.max(0, Math.cos(turn)) ** 1.5;
			return [
				Math.sin(turn) * (wide - 0.02 + (0.02 + 0.03) * out),
				y - Math.max(0, Math.cos(turn)) * out * 0.018,
				Math.cos(turn) * (deep - 0.02 + (0.02 + more) * out)
			];
		})
	);
	return sheets(shell, brim);
}
