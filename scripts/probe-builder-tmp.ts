import { buildProceduralEquipmentGroup } from '../src/three-runtime/ProceduralLabModels';
import { MOCK_EQUIPMENT_ASSETS } from '../src/data/catalogAssets';
const swt = MOCK_EQUIPMENT_ASSETS.find((a) => a.assetId === 'OL3D-EQP-SWT-0001')!;
const g = buildProceduralEquipmentGroup(swt as any, false);
const tids = new Set<string>();
const names: string[] = [];
g.traverse((o: any) => {
  if (o.userData?.terminalId) { tids.add(o.userData.terminalId); names.push(o.name + ':' + o.userData.terminalId); }
});
console.log('terminalIds:', [...tids].sort().join(','));
console.log('tagged:', names.join(' | '));
