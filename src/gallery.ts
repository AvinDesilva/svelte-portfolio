/** The pictures and clips of each project: clips play while they are in sight, and a tap opens any of them large. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Plays a silent clip. If the browser won't start it by itself, it gets a play button. */
function play(video: HTMLVideoElement) {
	if (calm.matches) video.controls = video.closest('dialog') !== null;
	else
		video.play().catch((e: DOMException) => {
			if (e.name === 'NotAllowedError' && video.closest('dialog')) video.controls = true;
		});
}

/** Safari refuses clips from servers that can't send them in parts. Then the whole file is fetched first. */
function rescue(video: HTMLVideoElement) {
	video.addEventListener(
		'error',
		async () => {
			const file = await fetch(video.src).then((r) => (r.ok ? r.blob() : null));
			if (!file) return;
			video.src = URL.createObjectURL(file);
			play(video);
		},
		{ once: true }
	);
}

/** `onOpen` is told when the large view opens and closes. */
export function gallery(onOpen: (open: boolean) => void) {
	const seen = new IntersectionObserver(
		(entries) => {
			for (const { target, isIntersecting } of entries) {
				const video = target as HTMLVideoElement;
				if (isIntersecting) play(video);
				else video.pause();
			}
		},
		{ threshold: 0.5 }
	);

	const viewer = document.querySelector<HTMLDialogElement>('#viewer')!;
	const track = viewer.querySelector<HTMLElement>('.track')!;
	const step = (by: number) => track.scrollBy({ left: by * track.clientWidth });

	for (const video of document.querySelectorAll<HTMLVideoElement>('.shots video')) {
		rescue(video);
		seen.observe(video);
	}
	for (const list of document.querySelectorAll<HTMLElement>('.shots')) {
		const shots = [...list.querySelectorAll<HTMLButtonElement>('button')];
		shots.forEach((shot, i) =>
			shot.addEventListener('click', () => {
				track.replaceChildren(
					...shots.map((s) => {
						const slide = document.createElement('figure');
						const media = s.firstElementChild!.cloneNode() as HTMLImageElement | HTMLVideoElement;
						const words = document.createElement('figcaption');
						words.textContent = s.textContent!.trim();
						slide.append(media, words);
						if (media instanceof HTMLVideoElement) {
							media.muted = true;
							rescue(media);
							seen.observe(media);
						} else media.loading = 'eager';
						return slide;
					})
				);
				viewer.showModal();
				track.scrollTo({ left: i * track.clientWidth, behavior: 'instant' });
				track.focus();
				onOpen(true);
			})
		);
	}
	viewer.querySelector('.previous')!.addEventListener('click', () => step(-1));
	viewer.querySelector('.next')!.addEventListener('click', () => step(1));
	viewer.querySelector('.shut')!.addEventListener('click', () => viewer.close());
	viewer.addEventListener('keydown', (e) => {
		if (e.key === 'ArrowLeft') step(-1);
		else if (e.key === 'ArrowRight') step(1);
		else return;
		e.preventDefault();
	});
	track.addEventListener('click', (e) => {
		// A tap beside the picture closes it.
		if (e.target === track || (e.target as Element).tagName === 'FIGURE') viewer.close();
	});
	viewer.addEventListener('close', () => {
		for (const v of track.querySelectorAll('video')) {
			v.pause();
			seen.unobserve(v);
		}
		track.replaceChildren();
		onOpen(false);
	});
}
