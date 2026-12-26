import type { createTown } from './town';

type Town = Awaited<ReturnType<typeof createTown>>;

/** The small buttons in the corner. The hand makes a drag pull the islands along. The other opens into see-through buttons that move, turn, zoom, recenter and level the islands. */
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

	const grab = document.querySelector<HTMLElement>('#grab')!;
	grab.addEventListener('click', () => {
		const on = grab.getAttribute('aria-pressed') !== 'true';
		grab.setAttribute('aria-pressed', String(on));
		town.pull(on);
	});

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

	const opener = box.querySelector<HTMLElement>('.opener')!;
	box.addEventListener('click', (e) => {
		const button = (e.target as Element).closest<HTMLElement>('button');
		if (button === opener) {
			const open = box.classList.toggle('open');
			opener.setAttribute('aria-expanded', String(open));
			opener.title = open ? 'Close' : 'Move the view';
		} else if (button?.id === 'flat') town.flatten();
		else if (button?.dataset.do === 'reset') town.recenter();
		// A press by keyboard or screen reader comes without a pointer.
		else if (button && !e.detail) does[button.dataset.do!]?.(1);
	});
}
