// The logo path -> a small extruded mesh for the hero (public/hero/eye.bin).
// Run from the project root: node tools/hero-eye/bake.mjs
// File: uint32 vertex count, uint32 index count, int16 xyz (1 = 1/16384 of the logo box), uint16 indices.
// Normals are not stored: the shader derives them, because every facet of the metal is flat.
import fs from "node:fs";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const svg = fs.readFileSync("public/brand/anubis-eye.svg", "utf8");
const box = svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
const rings = [];
let ring = [];
for (const [, op, args] of svg.match(/ d="([^"]+)"/)[1].matchAll(/([MLCZ])([^MLCZ]*)/g)) {
  const v = (args.match(/-?[\d.]+/g) ?? []).map(Number);
  if (op === "M") rings.push((ring = [new THREE.Vector2(v[0], v[1])]));
  if (op === "L") for (let i = 0; i < v.length; i += 2) ring.push(new THREE.Vector2(v[i], v[i + 1]));
  if (op === "C")
    for (let i = 0; i < v.length; i += 6) {
      const c = new THREE.CubicBezierCurve(ring.at(-1), ...[0, 2, 4].map((k) => new THREE.Vector2(v[i + k], v[i + k + 1])));
      ring.push(...c.getPoints(4).slice(1));
    }
}

/** Drops points that move the outline by less than `tol` logo units (the logo is 656 wide). */
function simplify(points, tol) {
  const keep = (a, b) => {
    let far = 0, at = -1;
    const line = new THREE.Line3(new THREE.Vector3(points[a].x, points[a].y), new THREE.Vector3(points[b].x, points[b].y));
    const q = new THREE.Vector3();
    for (let i = a + 1; i < b; i++) {
      const p = new THREE.Vector3(points[i].x, points[i].y);
      const d = line.closestPointToPoint(p, true, q).distanceTo(p);
      if (d > far) { far = d; at = i; }
    }
    return far > tol ? [...keep(a, at), ...keep(at, b)] : [points[a]];
  };
  const half = points.length >> 1;
  const last = points.length - 1;
  return [...keep(0, half), ...keep(half, last)];
}

const area = (r) => Math.abs(THREE.ShapeUtils.area(r));
const clean = rings.map((r) => simplify(r, 0.55)).filter((r) => r.length > 2 && area(r) > 12);
const inside = (p, r) => r.reduce((c, a, i) => { const b = r[(i + 1) % r.length]; return a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !c : c; }, false);
const depth = clean.map((r) => clean.filter((o) => o !== r && area(o) > area(r) && inside(r[0], o)).length);
const shapes = clean.flatMap((r, i) => {
  if (depth[i] % 2) return [];
  const s = new THREE.Shape(r);
  s.holes = clean.filter((h, j) => depth[j] === depth[i] + 1 && inside(h[0], r)).map((h) => new THREE.Path(h));
  return [s];
});
let g = new THREE.ExtrudeGeometry(shapes, { depth: 34, bevelEnabled: true, bevelThickness: 7, bevelSize: 2.5, bevelSegments: 2, curveSegments: 1 });
g.deleteAttribute("normal"); g.deleteAttribute("uv");
g.center(); g.rotateX(Math.PI);
g = mergeVertices(g, 0.01);
const p = g.attributes.position, n = p.count, idx = g.index.array;
if (n > 65535) throw new Error("too many vertices");
const out = Buffer.alloc(8 + n * 6 + idx.length * 2);
out.writeUInt32LE(n, 0); out.writeUInt32LE(idx.length, 4);
for (let i = 0; i < n * 3; i++) out.writeInt16LE(Math.round((p.array[i] / box[2]) * 16384), 8 + i * 2);
for (let i = 0; i < idx.length; i++) out.writeUInt16LE(idx[i], 8 + n * 6 + i * 2);
fs.writeFileSync("public/hero/eye.bin", out);
g.computeBoundingBox();

// The same outline, lighter, for the logo in the header: it is part of every page.
const flat = rings.map((r) => simplify(r, 0.9)).filter((r) => r.length > 2 && area(r) > 12);
const d = flat.map((r) => "M" + r.map((q) => `${+q.x.toFixed(1)} ${+q.y.toFixed(1)}`).join("L") + "Z").join("");
fs.writeFileSync("src/components/eye-path.ts", `// Made by tools/hero-eye/bake.mjs from public/brand/anubis-eye.svg. SVG units, y down.
export const EYE_VIEWBOX = [${box.join(", ")}] as const;
export const EYE_PATH =
  "${d}";
`);
console.log("logo path", d.length, "bytes");
console.log("shapes", shapes.length, "vertices", n, "triangles", idx.length / 3, "KB", Math.round(out.length / 1024), g.boundingBox);
