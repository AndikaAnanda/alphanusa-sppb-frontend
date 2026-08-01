let ctx: AudioContext | null = null;

/**
 * Browsers refuse to start audio before the page has seen a user gesture.
 * Call this from a click/keydown listener that fires early, so the context is
 * already running by the time a real alert needs it — a poll timer's async
 * callback is not itself a gesture and would otherwise be silently blocked.
 */
export function primeAudio() {
	if (!ctx) ctx = new AudioContext();
	if (ctx.state === 'suspended') void ctx.resume();
}

/** A short two-note chime — no audio asset, no network request. */
export function playChime() {
	if (!ctx) ctx = new AudioContext();
	if (ctx.state === 'suspended') void ctx.resume();

	const now = ctx.currentTime;
	for (const [i, freq] of [880, 1175].entries()) {
		const start = now + i * 0.12;
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();
		osc.type = 'sine';
		osc.frequency.value = freq;
		gain.gain.setValueAtTime(0.0001, start);
		gain.gain.exponentialRampToValueAtTime(0.2, start + 0.02);
		gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
		osc.connect(gain).connect(ctx.destination);
		osc.start(start);
		osc.stop(start + 0.32);
	}
}
