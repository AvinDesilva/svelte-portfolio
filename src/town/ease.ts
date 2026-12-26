/** From 0 to 1 as `t` does, slow at both ends, and staying there before and after. */
export const smooth = (t: number) => {
	const k = Math.min(1, Math.max(0, t));
	return k * k * (3 - 2 * k);
};

/**
 * Something done now and then: 1 for the first `long` seconds out of `every`, else 0. It takes `over` seconds to get
 * from the one to the other, so whoever does it doesn't jump into the next pose.
 */
export const spell = (t: number, every: number, long: number, over = 0.8) => {
	const at = t % every;
	return smooth(at / over) * (1 - smooth((at - long) / over));
};
