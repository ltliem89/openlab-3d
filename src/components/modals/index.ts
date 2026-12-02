// Vòng 7 (A3): SocraticTutorModal KHÔNG export qua barrel này nữa —
// nó được lazy-load từ App.tsx, export tĩnh ở đây khiến Vite không tách chunk được
// (cảnh báo INEFFECTIVE_DYNAMIC_IMPORT), giống trường hợp NeuralDeviceNetworkModal ở Vòng 6.
// Vòng 6 (D): NeuralDeviceNetworkModal KHÔNG export qua barrel này nữa —
// nó được lazy-load từ App.tsx, export tĩnh ở đây khiến Vite không tách chunk được
// (cảnh báo INEFFECTIVE_DYNAMIC_IMPORT). Các modal còn lại vẫn dùng chung qua barrel.
// Vòng 16 (Plan A — CK-A2): LabEnvironmentSpecModal / MicroMacroLensModal /
// SaveProjectModal / OpenProjectModal KHÔNG export qua barrel này nữa.
// LabEnvironmentSpecModal bị kéo vào chunk chính vì barrel export * nó trong
// khi LabViewport3D (chunk lazy) import trực tiếp — module chung bị hoist về
// chunk chính (55 KB source). 3 modal còn lại chỉ App dùng, mở theo nhu cầu
// nên lazy-load từ App.tsx như SocraticTutorModal. Barrel giờ trống — giữ
// file để các import cũ không vỡ, mọi modal đã có đường import trực tiếp/lazy.
