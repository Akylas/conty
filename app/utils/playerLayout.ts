/** pure maths of the player layout, no NativeScript import so it stays testable */

export function clamp(value: number, min = 0, max = 1) {
    return Math.min(max, Math.max(min, value));
}

export function lerp(from: number, to: number, e: number) {
    return from + (to - from) * e;
}

/** fast start, soft stop */
export function easeOutCubic(t: number) {
    return 1 - Math.pow(1 - t, 3);
}

/** the dock and the words only show on the last 40% of the move: 0 until e = .6, then 1 at e = 1 */
export function dockProgress(e: number) {
    return clamp((e - 0.6) / 0.4);
}

/** the aa button appears from the middle of the move */
export function textSizeButtonVisible(e: number) {
    return dockProgress(e) >= 0.5;
}

export const COVER_TOP = 112;
export const COVER_MAX_SIZE = 320;
export const COVER_THUMB_SIZE = 60;
export const DOCK_HEIGHT = 148;
export const DOCK_BOTTOM_MARGIN = 24;

/** the cover must fit between the header and the title block, the controls need about 394 dp under it */
export function getCoverSize(screenWidth: number, screenHeight: number) {
    return clamp(Math.min(screenWidth - 70, screenHeight - COVER_TOP - 394), 160, COVER_MAX_SIZE);
}

/** how much the words page takes: `e` goes to 0 or 1 from the position of a drag and its velocity */
export function settleTarget(e: number, velocity = 0) {
    if (Math.abs(velocity) > 0.5) {
        return velocity > 0 ? 1 : 0;
    }
    return e >= 0.5 ? 1 : 0;
}
