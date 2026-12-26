import {
	CanvasTexture,
	InstancedMesh,
	Matrix4,
	MeshBasicMaterial,
	PlaneGeometry,
	SRGBColorSpace
} from 'three';
import { ink, seeded, type Batch } from './kit';

const WIDE = 5.6;
const TALL = 1.6;
/** Height of the middle of a board: just under the grass, against the cliff. */
const MIDDLE = -1.5;

/** Where a sign hangs, seen from the middle of its island, and which way it faces. */
export type Hook = [x: number, z: number, turn: number];

/** The name, cut into the wood and painted. `ready` is called when the page's font has loaded. */
function painted(name: string, ready: () => void) {
	const c = document.createElement('canvas');
	c.width = 1024;
	c.height = 256;
	const g = c.getContext('2d')!;
	const map = new CanvasTexture(c);
	map.colorSpace = SRGBColorSpace;
	map.anisotropy = 8;
	const write = () => {
		g.clearRect(0, 0, c.width, c.height);
		g.font = '750 208px "Gabarito Variable", "Trebuchet MS", sans-serif';
		g.textAlign = 'center';
		g.textBaseline = 'alphabetic';
		g.fillStyle = '#2b140b';
		g.fillText(name, 512, 192, 980);
		g.fillStyle = '#ffe9b8';
		g.fillText(name, 512, 184, 980);
		map.needsUpdate = true;
	};
	write();
	document.fonts.load('750 100px "Gabarito Variable"', name).then(() => {
		write();
		ready();
	});
	return new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}

/** Wooden boards that hang on ropes over the cliff, one for each side an island is seen from. */
export function hangSigns(
	b: Batch,
	glow: Batch,
	{ name, paint, signs }: { name: string; paint: string; signs: Hook[] }
) {
	const rand = seeded(name.length * 7);
	for (const [x, z, turn] of signs)
		b.at(x, 0, z, turn, () => {
			const foot = MIDDLE - TALL / 2;
			// Three planks on two battens, in a painted frame
			for (let i = 0; i < 3; i++)
				b.box(
					WIDE + rand() * 0.24,
					TALL / 3 - 0.03,
					0.12,
					[ink.wood, '#9c5a34', ink.wood][i],
					(rand() - 0.5) * 0.12,
					foot + (i * TALL) / 3,
					0
				);
			for (const y of [foot - 0.08, foot + TALL - 0.06])
				b.box(WIDE + 0.36, 0.14, 0.2, paint, 0, y, 0.01);
			for (const s of [-1, 1]) {
				b.box(0.16, TALL + 0.1, 0.22, paint, s * (WIDE / 2 + 0.06), foot - 0.05, 0.01);
				for (const y of [foot - 0.01, foot + TALL + 0.01])
					b.ball(0.07, ink.gold, s * (WIDE / 2 + 0.06), y, 0.13, 1);
				// A beam out of the grass, and a rope down from it
				const side = s * WIDE * 0.34;
				b.box(0.2, 0.18, 1.5, ink.woodDark, side, -0.04, -0.5);
				b.rod([side, 0.02, 0.02], [side, foot + TALL, 0.02], 0.045, ink.sandLight);
				b.ring(0.12, 0.05, ink.sandLight, side, 0.05, 0.02);
				// A lantern at each end lights it
				const end = s * (WIDE / 2 + 0.42);
				b.box(0.5, 0.07, 0.07, ink.woodDark, s * (WIDE / 2 + 0.26), foot + TALL - 0.2, 0.05);
				b.cyl(0.05, 0.2, 0.12, ink.bamboo, end, foot + TALL - 0.42, 0.05, 8);
				glow.cyl(0.14, 0.11, 0.28, '#ffd27a', end, foot + TALL - 0.7, 0.05, 8);
				b.cyl(0.14, 0.14, 0.04, ink.bamboo, end, foot + TALL - 0.74, 0.05, 8);
			}
		});
}

/** The words on all boards of an island, in one draw. `ready` is called when the page's font has loaded. */
export function lettering({ name, signs }: { name: string; signs: Hook[] }, ready: () => void) {
	const mesh = new InstancedMesh(
		new PlaneGeometry(WIDE * 0.9, (WIDE * 0.9) / 4),
		painted(name, ready),
		signs.length
	);
	signs.forEach(([x, z, turn], i) =>
		mesh.setMatrixAt(
			i,
			new Matrix4()
				.makeRotationY(turn)
				.setPosition(x + Math.sin(turn) * 0.075, MIDDLE, z + Math.cos(turn) * 0.075)
		)
	);
	return mesh;
}

/** Larger than the boards, so that a finger finds them. */
export function signTargets(b: Batch, hooks: Hook[]) {
	for (const [x, z, turn] of hooks)
		b.at(x, 0, z, turn, () =>
			b.box(WIDE + 1, TALL + 0.9, 0.5, '#fff', 0, MIDDLE - TALL / 2 - 0.4, 0)
		);
	return b;
}
