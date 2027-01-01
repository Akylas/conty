/** points of a cookie (n lobes, relative depth) around a center: the same shape as the `cookie9` css class */
export function getCookiePoints(centerX: number, centerY: number, radius: number, lobes = 9, depth = 0.0476, steps = 72) {
    const points: number[] = [];
    for (let index = 0; index < steps; index++) {
        const angle = (2 * Math.PI * index) / steps;
        const pointRadius = radius * (1 - depth + depth * Math.cos(lobes * angle));
        points.push(centerX + pointRadius * Math.sin(angle), centerY - pointRadius * Math.cos(angle));
    }
    return points;
}
