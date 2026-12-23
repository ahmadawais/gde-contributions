/**
 * The GDE mark: a pair of code chevrons, < >, one arm in each Google colour. It is computed
 * from four line segments, so no image ships.
 *
 * Pixels are 0 (empty) or 1 to 4 (the arm: blue, red, yellow, green). Two pixel rows make one
 * terminal row (drawn with ▀/▄ half blocks), so a pixel is about square.
 */

export interface LogoArt {
	/** Terminal columns (one pixel each). */
	columns: number;
	/** Terminal rows (two pixels each). */
	rows: number;
	/** rows * 2 strings of `columns` digits. */
	pixels: string[];
	/** For each pixel, how far along its arm it sits, from the inner corner (0) to the tip (1). */
	along: number[][];
}

type Point = [number, number];

/** Distance from p to the segment a→b, and the share of the way along it. */
const toSegment = (p: Point, a: Point, b: Point) => {
	const dx = b[0] - a[0];
	const dy = b[1] - a[1];
	const t = Math.max(
		0,
		Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))
	);
	const x = a[0] + t * dx;
	const y = a[1] + t * dy;
	return { distance: Math.hypot(p[0] - x, p[1] - y), t };
};

/** Draw < > into a `columns` × `height` pixel grid. */
export const chevrons = (
	columns: number,
	height: number,
	inset: number,
	reach: number,
	thickness: number
): LogoArt => {
	const mid = height / 2;
	const top = height * 0.1;
	const bottom = height * 0.9;
	const left: Point = [inset, mid];
	const right: Point = [columns - inset, mid];
	const arms: [Point, Point][] = [
		[left, [inset + reach, top]],
		[left, [inset + reach, bottom]],
		[right, [columns - inset - reach, top]],
		[right, [columns - inset - reach, bottom]]
	];
	const pixels: string[] = [];
	const along: number[][] = [];
	for (let y = 0; y < height; y++) {
		let row = '';
		const shares: number[] = [];
		for (let x = 0; x < columns; x++) {
			const p: Point = [x + 0.5, y + 0.5];
			let best = 0;
			let bestDistance = Infinity;
			let share = 0;
			arms.forEach(([a, b], i) => {
				const { distance, t } = toSegment(p, a, b);
				if (distance <= thickness && distance < bestDistance - 0.01) {
					best = i + 1;
					bestDistance = distance;
					share = t;
				}
			});
			// Where an upper and a lower arm meet, the upper one takes the top half.
			if (best && Math.abs(p[1] - mid) < thickness) {
				const leftSide = best <= 2;
				best = (leftSide ? 1 : 3) + (p[1] < mid ? 0 : 1);
			}
			row += String(best);
			shares.push(share);
		}
		pixels.push(row);
		along.push(shares);
	}
	return { columns, rows: Math.ceil(height / 2), pixels, along };
};

/** The intro mark, 28 × 13. */
export const LOGO_LARGE = chevrons(28, 26, 2.6, 7.6, 2.1);

/** For narrow terminals, the done screens, and the stats corner, 14 × 7. */
export const LOGO_SMALL = chevrons(14, 14, 1.4, 3.7, 1.2);
