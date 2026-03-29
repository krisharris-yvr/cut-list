import { readFileSync } from 'fs';

const buf = readFileSync('miter_saw.glb');
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf-8'));

const nodes = json.nodes || [];
const meshes = json.meshes || [];

// Find all mesh nodes and their bounding boxes from accessors
const accessors = json.accessors || [];
const bufferViews = json.bufferViews || [];
const binOffset = 20 + jsonLen + 8; // GLB header + JSON chunk header + BIN chunk header

// For each mesh node, get position accessor min/max
const meshNodes = [];

function walkNodes(idx, depth = 0) {
  const n = nodes[idx];
  if (n.mesh !== undefined) {
    const mesh = meshes[n.mesh];
    const prims = mesh.primitives || [];
    if (prims.length > 0 && prims[0].attributes?.POSITION !== undefined) {
      const acc = accessors[prims[0].attributes.POSITION];
      if (acc.min && acc.max) {
        meshNodes.push({
          name: n.name || `node_${idx}`,
          meshName: mesh.name || `mesh_${n.mesh}`,
          idx,
          min: acc.min,
          max: acc.max,
          center: [
            (acc.min[0] + acc.max[0]) / 2,
            (acc.min[1] + acc.max[1]) / 2,
            (acc.min[2] + acc.max[2]) / 2,
          ],
          size: [
            acc.max[0] - acc.min[0],
            acc.max[1] - acc.min[1],
            acc.max[2] - acc.min[2],
          ],
          verts: acc.count
        });
      }
    }
  }
  (n.children || []).forEach(c => walkNodes(c, depth + 1));
}

const scenes = json.scenes || [];
(scenes[0]?.nodes || []).forEach(r => walkNodes(r));

// Sort by Y center to understand vertical layout
meshNodes.sort((a, b) => a.center[1] - b.center[1]);

// Print summary with spatial info
console.log(`Total mesh nodes: ${meshNodes.length}`);
console.log('');

// Global bounds
const gMin = [Infinity, Infinity, Infinity];
const gMax = [-Infinity, -Infinity, -Infinity];
meshNodes.forEach(m => {
  for (let i = 0; i < 3; i++) {
    gMin[i] = Math.min(gMin[i], m.min[i]);
    gMax[i] = Math.max(gMax[i], m.max[i]);
  }
});
console.log(`Global bounds: X[${gMin[0].toFixed(3)}, ${gMax[0].toFixed(3)}] Y[${gMin[1].toFixed(3)}, ${gMax[1].toFixed(3)}] Z[${gMin[2].toFixed(3)}, ${gMax[2].toFixed(3)}]`);
console.log(`Global size: ${(gMax[0]-gMin[0]).toFixed(3)} x ${(gMax[1]-gMin[1]).toFixed(3)} x ${(gMax[2]-gMin[2]).toFixed(3)}`);
console.log('');

// Print all with spatial data, grouped by Y region
const yRange = gMax[1] - gMin[1];
const yMid = gMin[1] + yRange * 0.5;

console.log('=== ALL PARTS (sorted by Y center) ===');
meshNodes.forEach(m => {
  const maxDim = Math.max(...m.size);
  const isCircular = m.size[0] > 0 && m.size[2] > 0 &&
    Math.abs(m.size[0] - m.size[2]) / Math.max(m.size[0], m.size[2]) < 0.3;
  const tag = isCircular && maxDim > 0.1 ? ' [CIRCULAR]' : '';
  console.log(`${m.name.padEnd(20)} center=(${m.center.map(v=>v.toFixed(3)).join(', ')}) size=(${m.size.map(v=>v.toFixed(3)).join(', ')}) verts=${m.verts}${tag}`);
});
