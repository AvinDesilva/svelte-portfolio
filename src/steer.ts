import type { createTown } from './town';

type Town = Awaited<ReturnType<typeof createTown>>;

/** The see-through buttons in the corner: they move, turn, zoom, recenter and level the islands. */
export function steer(town: Town) {
	const box = document.querySelector<HTMLElement>('#steer')!;
	/** What each button does. `n` is 1 for a press, and less for each beat while it is held down. */
	const does: Record<string, (n: number) => void> = {
		// The view goes the way the arrow points, so the islands go the other way.
		left: (n) => town.move(80 * n, 0),
		right: (n) => town.move(-80 * n, 0),
		up: (n) => town.move(0, 80 * n),
		down: (n) => town.move(0, -80 * n),
		'turn-left': (n) => town.spin(-0.35 * n),
		'turn-right': (n) => town.spin(0.35 * n),
		in: (n) => town.zoom(1.3 ** n),
		out: (n) => town.zoom(1.3 ** -n)
	};

	let timer = 0;
	const letGo = () => clearInterval(timer);
	box.addEventListener('pointerdown', (e) => {
		if (e.button) return;
		const act = does[(e.target as Element).closest<HTMLElement>('button')?.dataset.do ?? ''];
		if (!act) return;
		letGo();
		act(1);
		// Held down, it carries on.
		const from = performance.now() + 350;
		timer = window.setInterval(() => {
			if (performance.now() > from) act(0.14);
		}, 40);
	});
	for (const end of ['pointerup', 'pointercancel', 'blur']) addEventListener(end, letGo);
	box.addEventListener('contextmenu', (e) => e.preventDefault());

	const level = box.querySelector<HTMLElement>('#flat')!;
	let flat = false;
	box.addEventListener('click', (e) => {
		const button = (e.target as Element).closest<HTMLElement>('button');
		if (button === level) {
			flat = !flat;
			level.textContent = flat ? 'Tilted view' : 'Flat view';
			town.flatten(flat);
		} else if (button?.dataset.do === 'reset') town.recenter();
		// A press by keyboard or screen reader comes without a pointer.
		else if (button && !e.detail) does[button.dataset.do!]?.(1);
	});
}
