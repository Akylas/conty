import { easeOutCubic } from '~/utils/playerLayout';

/** drives a value from `from` to `to` on animation frames, returns a function that stops it */
export function animateValue(from: number, to: number, duration: number, onUpdate: (value: number) => void, onEnd?: () => void, easing = easeOutCubic) {
    const start = Date.now();
    let frame: number;
    let cancelled = false;
    const step = () => {
        if (cancelled) {
            return;
        }
        const progress = Math.min(1, (Date.now() - start) / duration);
        onUpdate(from + (to - from) * easing(progress));
        if (progress < 1) {
            frame = requestAnimationFrame(step);
        } else {
            onEnd?.();
        }
    };
    frame = requestAnimationFrame(step);
    return () => {
        cancelled = true;
        cancelAnimationFrame(frame);
    };
}
