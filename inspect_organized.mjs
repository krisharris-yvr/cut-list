import { readFileSync } from 'fs';

const buf = readFileSync('miter_saw_organized.glb');
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf-8'));

const nodes = json.nodes || [];
const scenes = json.scenes || [];

function printNode(idx, depth = 0) {
  const n = nodes[idx];
  const childCount = (n.children || []).length;
  const meshInfo = n.mesh !== undefined ? ` [mesh]` : '';
  const pos = n.translation ? ` pos=(${n.translation.map(v=>v.toFixed(2)).join(', ')})` : '';
  const pad = '  '.repeat(depth);

  // For nodes with many children, just show count
  if (childCount > 20) {
    console.log(`${pad}${n.name || `node_${idx}`}${meshInfo}${pos} (${childCount} children)`);
  } else {
    console.log(`${pad}${n.name || `node_${idx}`}${meshInfo}${pos}`);
    (n.children || []).forEach(c => printNode(c, depth + 1));
  }
}

const rootNodes = scenes[0]?.nodes || [];
console.log('Scene hierarchy:');
rootNodes.forEach(r => printNode(r));

// Count meshes per top-level group
function countMeshes(idx) {
  const n = nodes[idx];
  let count = n.mesh !== undefined ? 1 : 0;
  (n.children || []).forEach(c => count += countMeshes(c));
  return count;
}

console.log('\nMesh counts per group:');
rootNodes.forEach(r => {
  const n = nodes[r];
  (n.children || []).forEach(c => {
    const cn = nodes[c];
    console.log(`  ${cn.name}: ${countMeshes(c)} meshes`);
  });
});
