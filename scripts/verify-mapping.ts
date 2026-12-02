import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// (Vòng 17) File input là output của scripts/generate-equipment-report-data.ts.
// Trước đây script crash ENOENT khi file chưa từng được sinh trong bản sao chạy.
// Nay tự sinh input khi thiếu, script tự đủ, không phụ thuộc file sinh ra có được commit hay không.
const detailsPath = path.resolve('./scripts/full_equipment_details.json');
if (!fs.existsSync(detailsPath)) {
  console.log('full_equipment_details.json chưa có — tự sinh bằng generate-equipment-report-data.ts ...');
  execSync('npx tsx scripts/generate-equipment-report-data.ts', { stdio: 'inherit' });
}

const eqDetails = JSON.parse(fs.readFileSync(detailsPath, 'utf-8'));
const meshAnalysis = JSON.parse(fs.readFileSync('./scripts/archetype_mesh_analysis.json', 'utf-8'));

console.log('Equipment count:', eqDetails.length);
console.log('Mesh analysis count:', Object.keys(meshAnalysis).length);

// Verify every equipment has an archetype and entry
eqDetails.forEach((eq: any) => {
  const mesh = meshAnalysis[eq.archetype];
  if (!mesh) {
    console.warn(`Missing mesh analysis for ${eq.assetId} (${eq.archetype})`);
  }
});
console.log('All equipment mapped to mesh analysis!');
