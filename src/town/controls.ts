import { clamp } from './kit';

interface Options {
	/** Takes the touches: the canvas and the labels over it. */
	stage: HTMLElement;
	canvas: HTMLCanvasElement;
	calm: boolean;
	/** Where the middle of the view is on the screen. */
	middle: () => { cx: number; cy: number };
	/** Moves the islands over the screen by this many pixels, by changing what is in the middle. */
	slide: (x: number, y: number) => void;
	onTap: (e: PointerEvent) => void;
	/** How far the view can be tilted by hand, down and up. */
	tilts: [number, number];
	/** The last finger was lifted after a drag. */
	onLetGo: () => void;
	/** The mouse moved over the canvas, or left it. */
	onHover: (e: PointerEvent | null) => void;
	/** Something is about to move. */
	wake: (ms?: number) => void;
}

/** Turning, tilting and zooming by touch, mouse and wheel. */
export function createControls(o: Options) {
	const { stage, canvas } = o;
	/** What the visitor has changed by hand, on top of the view for this place. x, y and z move the point in the middle. */
	const hand = { turn: 0, tilt: 0, zoom: 1, x: 0, y: 0, z: 0 };
	/** How fast the islands still turn after letting go. */
	let glide = 0;
	const gliding = () => Math.abs(glide) > 0.02;

	// One finger spins and tilts, or pulls the islands along. Two fingers zoom and move.
	const fingers = new Map<number, { x: number; y: number }>();
	let start0 = { x: 0, y: 0 };
	let moved = false;
	/** Whether dragging pulls the islands along instead of turning them: always, or only this time. */
	const pull = { always: false, now: false };
	let lastMove = 0;
	const zoomAt = (x: number, y: number, by: number) => {
		const zoom = clamp(hand.zoom * by, 0.7, 5);
		const ratio = zoom / hand.zoom;
		const middle = o.middle();
		const box = canvas.getBoundingClientRect();
		hand.zoom = zoom;
		// Whatever is under the pointer stays there.
		o.slide((middle.cx - (x - box.left)) * (ratio - 1), (middle.cy - (y - box.top)) * (ratio - 1));
	};
	stage.addEventListener('pointerdown', (e) => {
		if (e.pointerType === 'mouse' && e.button && e.button !== 2) return;
		if (!fingers.size) {
			pull.now = pull.always || e.shiftKey || e.button === 2;
			stage.classList.toggle('pulling', pull.now);
			moved = false;
			start0 = { x: e.clientX, y: e.clientY };
		} else moved = true;
		fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		glide = 0;
	});
	stage.addEventListener('pointermove', (e) => {
		const f = fingers.get(e.pointerId);
		if (!f) {
			if (e.pointerType === 'mouse') {
				if (e.target === canvas) o.onHover(e);
			}
			return;
		}
		if (
			!moved &&
			Math.hypot(e.clientX - start0.x, e.clientY - start0.y) < (e.pointerType === 'touch' ? 9 : 5)
		)
			return;
		if (!moved) {
			moved = true;
			f.x = e.clientX;
			f.y = e.clientY;
		}
		if (!stage.hasPointerCapture(e.pointerId)) stage.setPointerCapture(e.pointerId);
		const dx = e.clientX - f.x;
		const dy = e.clientY - f.y;
		if (fingers.size === 1 && pull.now) o.slide(dx, dy);
		else if (fingers.size === 1) {
			// Dragging across the whole screen turns the islands a little over halfway round.
			const by = (-dx / clamp(canvas.clientWidth, 320, 900)) * 3.6;
			hand.turn += by;
			// A phone held sideways leaves less room to drag, so there it takes less.
			const steep = 0.003 * clamp(800 / canvas.clientHeight, 1, 1.7);
			hand.tilt = clamp(hand.tilt + dy * steep, ...o.tilts);
			const gap = Math.max(8, e.timeStamp - lastMove);
			glide = glide * 0.6 + clamp((by / gap) * 1000, -7, 7) * 0.4;
		} else {
			const other = [...fingers].find(([id]) => id !== e.pointerId)![1];
			const was = Math.hypot(f.x - other.x, f.y - other.y);
			const is = Math.hypot(e.clientX - other.x, e.clientY - other.y);
			o.slide(dx / 2, dy / 2);
			if (was > 10) zoomAt((e.clientX + other.x) / 2, (e.clientY + other.y) / 2, is / was);
		}
		lastMove = e.timeStamp;
		f.x = e.clientX;
		f.y = e.clientY;
		o.wake();
	});
	const release = (e: PointerEvent) => {
		if (!fingers.delete(e.pointerId)) return;
		if (!fingers.size) stage.classList.remove('pulling');
		if (e.timeStamp - lastMove > 80 || o.calm) glide = 0;
		if (e.type === 'pointerup' && !moved && !e.button && e.target === canvas) {
			o.onTap(e);
		}
		if (moved && !fingers.size) o.onLetGo();
		o.wake(2500);
	};
	stage.addEventListener('pointerup', release);
	stage.addEventListener('pointercancel', release);
	stage.addEventListener('pointerleave', () => o.onHover(null));
	// Letting go over a label after a drag must not open it.
	stage.addEventListener(
		'click',
		(e) => {
			if (moved) {
				e.preventDefault();
				e.stopPropagation();
			}
		},
		true
	);
	for (const other of ['dragstart', 'contextmenu'])
		stage.addEventListener(other, (e) => e.preventDefault());
	stage.addEventListener(
		'wheel',
		(e) => {
			e.preventDefault();
			zoomAt(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY, -60, 60) * 0.005));
			o.wake();
		},
		{ passive: false }
	);

	return {
		hand,
		/** Makes every drag pull the islands along, or turn them again. */
		pull(on: boolean) {
			pull.always = on;
			stage.classList.toggle('pull', on);
		},
		/** Whether a finger is down. */
		get touched() {
			return fingers.size > 0;
		},
		get gliding() {
			return gliding();
		},
		/** Turns on for `dt` seconds after a swipe. */
		coast(dt: number) {
			if (fingers.size || !gliding()) return;
			hand.turn += glide * dt;
			glide *= Math.exp(-dt * 3.2);
		},
		/** Zooms on what is in the middle of the view. */
		zoom(by: number) {
			const { cx, cy } = o.middle();
			const box = canvas.getBoundingClientRect();
			zoomAt(box.left + cx, box.top + cy, by);
		},
		/** Stops the turning that goes on after a swipe. */
		halt() {
			glide = 0;
		},
		reset() {
			glide = 0;
			Object.assign(hand, { turn: 0, tilt: 0, zoom: 1, x: 0, y: 0, z: 0 });
		}
	};
}
