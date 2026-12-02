import fs from 'fs';

const code = fs.readFileSync('src/three-runtime/ProceduralLabModels.ts', 'utf8');

const archetypes = [
  'electronic-balance',
  'graduated-cylinder',
  'beaker-250',
  'overflow-can',
  'spring-dynamometer',
  'vernier-caliper',
  'calibration-weight',
  'solid-cylinder',
  'solid-sphere',
  'solid-block',
  'hollow-cylinder',
  'erlenmeyer-flask',
  'retort-stand',
  'optical-lens',
  'laser-source',
  'semicircular-slab',
  'optical-prism',
  'magnifying-glass',
  'galvanometer',
  'digital-multimeter',
  'induction-coil-led',
  'porcelain-dish',
  'separatory-funnel',
  'distillation-flask',
  'optical-microscope',
  'dna-double-helix',
  'thermometer',
  'water-dispenser',
  'optical-bench',
  'optical-lamp',
  'frosted-f-object',
  'optical-screen',
  'optical-power-supply',
  'optical-lens-box',
  'lever-balance-apparatus',
  'communicating-vessels-3way',
  // (Vòng 20) 12 archetype còn thiếu mục mesh-analysis trong verify-mapping
  // (warning-only từ Vòng 17): bổ sung để đủ 48/48. Tất cả đều có case
  // thật trong buildProceduralEquipmentGroup.
  'ruler-30',
  'digital-stopwatch',
  'test-tube',
  'alcohol-burner',
  'chemical-sample',
  'resistor-sample',
  'rheostat',
  'wire-gauze',
  'incandescent-lamp-socket',
  'plant-twig-leafy',
  'plant-twig-bare',
  'ph-indicator-strip',
];

/**
 * (Vòng 20) Trích thân hàm top-level `function NAME(...) { ... }` bằng cách
 * đếm ngoặc nhọn, bỏ qua chuỗi (', ", template literal kèm ${}) và comment.
 * Trả về null khi không tìm thấy định nghĩa hàm (ví dụ `const buildFRay =`
 * là arrow function lồng trong hàm khác, hay `customHtmlMod.buildEquipmentGroup`
 * là method của module HTML — hai trường hợp này không phải builder helper
 * top-level nên bỏ qua, không bịa dữ liệu).
 */
function extractFunctionBody(src: string, fnName: string): string | null {
  const m = src.match(new RegExp(`(?:export\\s+)?function\\s+${fnName}\\s*\\(`));
  if (!m || m.index === undefined) return null;
  const openIdx = src.indexOf('{', m.index);
  if (openIdx === -1) return null;
  // Máy quét trạng thái: 'code' | 'sq' | 'dq' | 'tpl' | 'line' | 'block'.
  // Khi gặp ${ trong template literal thì đẩy 'tpl' xuống stack và quay về
  // 'code'; dấu } đóng ${ sẽ pop trở lại 'tpl'.
  type State = 'code' | 'sq' | 'dq' | 'tpl' | 'line' | 'block';
  const stack: State[] = ['code'];
  // Độ sâu ngoặc tại thời điểm vào mỗi ${...} (để biết dấu } nào đóng ${,
  // dấu } nào chỉ đóng object literal bên trong nó).
  const interpDepths: number[] = [];
  let depth = 0;
  let i = openIdx;
  while (i < src.length) {
    const st = stack[stack.length - 1];
    const ch = src[i];
    const nxt = src[i + 1];
    if (st === 'line') {
      if (ch === '\n') stack.pop();
      i += 1;
      continue;
    }
    if (st === 'block') {
      if (ch === '*' && nxt === '/') { stack.pop(); i += 2; continue; }
      i += 1;
      continue;
    }
    if (st === 'sq' || st === 'dq') {
      const q = st === 'sq' ? "'" : '"';
      if (ch === '\\') { i += 2; continue; }
      if (ch === q) stack.pop();
      i += 1;
      continue;
    }
    if (st === 'tpl') {
      if (ch === '\\') { i += 2; continue; }
      if (ch === '`') { stack.pop(); i += 1; continue; }
      if (ch === '$' && nxt === '{') { stack.push('code'); interpDepths.push(depth); i += 2; continue; }
      i += 1;
      continue;
    }
    // st === 'code'
    if (ch === '/' && nxt === '/') { stack.push('line'); i += 2; continue; }
    if (ch === '/' && nxt === '*') { stack.push('block'); i += 2; continue; }
    if (ch === "'") { stack.push('sq'); i += 1; continue; }
    if (ch === '"') { stack.push('dq'); i += 1; continue; }
    if (ch === '`') { stack.push('tpl'); i += 1; continue; }
    if (ch === '{') {
      depth += 1;
      i += 1;
      continue;
    }
    if (ch === '}') {
      // Đóng ${...}: độ sâu đã về đúng mức lúc vào ${, không trừ depth
      // (dấu { của ${ không được tính vào depth).
      if (
        stack.length > 1 &&
        stack[stack.length - 2] === 'tpl' &&
        interpDepths.length > 0 &&
        depth === interpDepths[interpDepths.length - 1]
      ) {
        stack.pop();
        interpDepths.pop();
        i += 1;
        continue;
      }
      depth -= 1;
      if (depth === 0) return src.slice(openIdx, i + 1);
      i += 1;
      continue;
    }
    i += 1;
  }
  return null;
}

const results: Record<string, { nodeNames: string[], materials: string[], features: string[] }> = {};

for (const arch of archetypes) {
  const casePattern = new RegExp(`case\\s+['"]${arch}['"]:[\\s\\S]*?(?:break;|return\\s+group;)`, 'm');
  const match = code.match(casePattern);
  if (match) {
    const block = match[0];
    // (Vòng 20) Một số case chỉ gọi helper builder (wire-gauze gọi
    // buildTripodWithGauze; plant-twig-* gọi buildTwigFlask + buildPlantTwig)
    // nên node/material thật nằm trong thân helper, không nằm trong case.
    // Theo helper để trích dữ liệu thật thay vì để mục rỗng. Tương tự,
    // vật liệu thủy tinh/nước dùng chung qua createGlassMaterial /
    // createWaterMaterial (trả về MeshPhysicalMaterial) — theo luôn để
    // test-tube (và các bình thủy tinh khác) không bị materials rỗng.
    let extra = '';
    const helperNames = [...block.matchAll(/\b(build[A-Z][A-Za-z0-9]*)\s*\(/g)].map((m) => m[1]);
    const materialHelpers = [...block.matchAll(/\b(create[A-Z][A-Za-z0-9]*Material)\s*\(/g)].map((m) => m[1]);
    for (const h of [...new Set([...helperNames, ...materialHelpers])]) {
      const body = extractFunctionBody(code, h);
      if (body) extra += `\n${body}`;
    }
    const full = block + extra;
    // Phát hiện feature chạy trên text đã bỏ dòng nhãn `case '...': {`:
    // nhãn là định danh archetype, không phải nội dung builder — nếu không
    // bỏ thì 'wire-gauze' tự kích feature 'Electrical Terminal / Wiring'
    // dù lưới tản nhiệt không phải dây điện.
    const featureText = block.split('\n').slice(1).join('\n') + extra;
    const nodeNames = [...full.matchAll(/\.name\s*=\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    const materials = [...full.matchAll(/new\s+THREE\.(Mesh[A-Za-z0-9]+Material|LineBasicMaterial)/g)].map((m) => m[1]);
    const features: string[] = [];
    if (featureText.includes('CanvasTexture')) features.push('CanvasTexture Dynamic Readout');
    if (featureText.includes('ExtrudeGeometry')) features.push('ExtrudeGeometry with Bevel');
    if (featureText.includes('TorusGeometry')) features.push('Torus Chamfered Edge Reflectors');
    if (featureText.includes('userData')) features.push('State Sync via userData');
    if (featureText.includes('liquid')) features.push('Dynamic Liquid Level & Meniscus');
    // (Vòng 20) Không dùng includes('ray') nữa: nó kích nhầm trên 'Gray'
    // (cân điện tử), 'Tray' (khay hứng nước, hộp lens), 'Ray trượt' (ray
    // trượt kim loại của biến trở — tiếng Việt, không phải tia quang học).
    // Chỉ nhận các token tia quang học thật: Incident/Laser Ray, f_rays,
    // rayOffset/rayAngle, Raycaster, refract, Snell.
    if (/incident[\s_]ray|laser[\s_]rays?|f_rays?|ray(offset|angle)|raycaster|refract|snell|ray\s*trace|raytrace|traceray/i.test(featureText)) features.push('Optical Ray Tracing & Refraction');
    if (featureText.includes('circuit') || featureText.includes('wire') || featureText.includes('terminal')) features.push('Electrical Terminal / Wiring');

    results[arch] = {
      nodeNames: [...new Set(nodeNames)],
      materials: [...new Set(materials)],
      features,
    };
  } else {
    results[arch] = { nodeNames: [], materials: [], features: ['External / Helper Builder'] };
  }
}

fs.writeFileSync('./scripts/archetype_mesh_analysis.json', JSON.stringify(results, null, 2), 'utf-8');
console.log('Archetype mesh analysis saved!');
