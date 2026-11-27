import { geoAzimuthalEqualArea, geoPath, geoCentroid } from 'd3-geo';

// Render a single country outline, centred with an equal-area projection (works across the antimeridian).
export function silhouetteSVG(feature, size = 260) {
  const [cx, cy] = geoCentroid(feature);
  const proj = geoAzimuthalEqualArea().rotate([-cx, -cy]).fitExtent([[10, 10], [size - 10, size - 10]], feature);
  return `<svg class="silhouette" viewBox="0 0 ${size} ${size}" role="img" aria-label="Country outline"><path d="${geoPath(proj)(feature)}"/></svg>`;
}
