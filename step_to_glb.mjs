import occtimportjs from 'occt-import-js';
import { readFileSync, writeFileSync } from 'fs';

async function main() {
  const occt = await occtimportjs();

  const stepData = readFileSync('/Users/kris/Downloads/Miter saw DWS727.stp');
  // Convert Node Buffer to Uint8Array for WASM
  const uint8 = new Uint8Array(stepData);
  console.log(`Parsing STEP file (${(stepData.length/1024/1024).toFixed(1)} MB)...`);

  const result = occt.ReadStepFile(uint8, null);

  console.log(`Success: ${result.success}`);
  console.log(`Meshes: ${result.meshes.length}`);

  // Print all component names
  console.log('\n=== COMPONENTS ===');
  result.meshes.forEach((mesh, i) => {
    console.log(`${i}: "${mesh.name}" - faces: ${mesh.index.length / 3}, color: ${mesh.color ? `rgb(${mesh.color[0]},${mesh.color[1]},${mesh.color[2]})` : 'none'}`);
  });

  // Build a GLB with named meshes
  // We'll use a minimal glTF JSON builder
  const gltf = {
    asset: { version: "2.0", generator: "cutlist-step-converter" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: "miter_saw", children: [] }],
    meshes: [],
    accessors: [],
    bufferViews: [],
    buffers: [],
    materials: [],
  };

  const materialMap = {};
  const bufferChunks = [];
  let byteOffset = 0;

  function addMaterial(color) {
    // Colors from STEP are already 0-1 floats
    const r = color ? color[0] : 0.6;
    const g = color ? color[1] : 0.6;
    const b = color ? color[2] : 0.6;
    const key = `${r.toFixed(3)}_${g.toFixed(3)}_${b.toFixed(3)}`;
    if (materialMap[key] !== undefined) return materialMap[key];
    const idx = gltf.materials.length;

    // Determine material type from color
    const brightness = (r + g + b) / 3;
    const isYellow = r > 0.5 && g > 0.2 && b < 0.1;
    const isRed = r > 0.4 && g < 0.1 && b < 0.1;
    const isDark = brightness < 0.1;

    let metalness = 0.5, roughness = 0.5;
    if (isYellow) { metalness = 0.05; roughness = 0.4; }
    else if (isRed) { metalness = 0.05; roughness = 0.35; }
    else if (isDark) { metalness = 0.2; roughness = 0.7; }
    else if (brightness > 0.4) { metalness = 0.7; roughness = 0.3; }

    gltf.materials.push({
      name: `mat_${key}`,
      pbrMetallicRoughness: {
        baseColorFactor: [r, g, b, 1.0],
        metallicFactor: metalness,
        roughnessFactor: roughness,
      }
    });
    materialMap[key] = idx;
    return idx;
  }

  function alignTo4(n) { return Math.ceil(n / 4) * 4; }

  function addBufferView(data, target) {
    const padded = alignTo4(data.byteLength);
    const paddedBuf = Buffer.alloc(padded);
    Buffer.from(data.buffer, data.byteOffset, data.byteLength).copy(paddedBuf);

    const bvIdx = gltf.bufferViews.length;
    gltf.bufferViews.push({
      buffer: 0,
      byteOffset: byteOffset,
      byteLength: data.byteLength,
      ...(target ? { target } : {})
    });
    bufferChunks.push(paddedBuf);
    byteOffset += padded;
    return bvIdx;
  }

  for (let i = 0; i < result.meshes.length; i++) {
    const mesh = result.meshes[i];
    const name = mesh.name || `part_${i}`;

    // Skip empty meshes
    if (!mesh.attributes?.position?.array?.length) continue;

    const positions = new Float32Array(mesh.attributes.position.array);
    const normals = mesh.attributes.normal ? new Float32Array(mesh.attributes.normal.array) : null;
    const indices = new Uint32Array(mesh.index.array);

    // Compute bounds
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let j = 0; j < positions.length; j += 3) {
      minX = Math.min(minX, positions[j]);
      minY = Math.min(minY, positions[j+1]);
      minZ = Math.min(minZ, positions[j+2]);
      maxX = Math.max(maxX, positions[j]);
      maxY = Math.max(maxY, positions[j+1]);
      maxZ = Math.max(maxZ, positions[j+2]);
    }

    // Position accessor
    const posBvIdx = addBufferView(positions, 34962);
    const posAccIdx = gltf.accessors.length;
    gltf.accessors.push({
      bufferView: posBvIdx,
      componentType: 5126,
      count: positions.length / 3,
      type: "VEC3",
      min: [minX, minY, minZ],
      max: [maxX, maxY, maxZ],
    });

    // Normal accessor
    let normAccIdx = undefined;
    if (normals) {
      const normBvIdx = addBufferView(normals, 34962);
      normAccIdx = gltf.accessors.length;
      gltf.accessors.push({
        bufferView: normBvIdx,
        componentType: 5126,
        count: normals.length / 3,
        type: "VEC3",
      });
    }

    // Index accessor
    const idxBvIdx = addBufferView(indices, 34963);
    const idxAccIdx = gltf.accessors.length;
    gltf.accessors.push({
      bufferView: idxBvIdx,
      componentType: 5125,
      count: indices.length,
      type: "SCALAR",
    });

    // Material
    const matIdx = addMaterial(mesh.color);

    // Mesh
    const meshIdx = gltf.meshes.length;
    const prim = {
      attributes: { POSITION: posAccIdx },
      indices: idxAccIdx,
      material: matIdx,
    };
    if (normAccIdx !== undefined) prim.attributes.NORMAL = normAccIdx;
    gltf.meshes.push({ name, primitives: [prim] });

    // Node
    const nodeIdx = gltf.nodes.length;
    gltf.nodes.push({ name, mesh: meshIdx });
    gltf.nodes[0].children.push(nodeIdx);
  }

  // Build binary buffer
  const totalBuffer = Buffer.concat(bufferChunks);
  gltf.buffers.push({ byteLength: totalBuffer.byteLength });

  // Build GLB
  const jsonStr = JSON.stringify(gltf);
  const jsonBuf = Buffer.from(jsonStr);
  const jsonPadded = Buffer.alloc(alignTo4(jsonBuf.length), 0x20); // pad with spaces
  jsonBuf.copy(jsonPadded);

  const header = Buffer.alloc(12);
  const jsonChunkHeader = Buffer.alloc(8);
  const binChunkHeader = Buffer.alloc(8);

  const totalLen = 12 + 8 + jsonPadded.length + 8 + totalBuffer.length;

  header.writeUInt32LE(0x46546C67, 0); // glTF magic
  header.writeUInt32LE(2, 4);           // version
  header.writeUInt32LE(totalLen, 8);    // total length

  jsonChunkHeader.writeUInt32LE(jsonPadded.length, 0);
  jsonChunkHeader.writeUInt32LE(0x4E4F534A, 4); // JSON

  binChunkHeader.writeUInt32LE(totalBuffer.length, 0);
  binChunkHeader.writeUInt32LE(0x004E4942, 4); // BIN

  const glb = Buffer.concat([header, jsonChunkHeader, jsonPadded, binChunkHeader, totalBuffer]);

  const outPath = '/Users/kris/cut-list/miter_saw_step.glb';
  writeFileSync(outPath, glb);
  console.log(`\nWritten: ${outPath} (${(glb.length / 1024 / 1024).toFixed(1)} MB)`);
}

main().catch(console.error);
