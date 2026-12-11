import React from 'react';
import { EquipmentThumbnailSvg } from '../common/EquipmentThumbnailSvg';
import { MathFormula } from '../common/MathFormula';
import { PlayCircle, X } from 'lucide-react';

interface StudentVideoGuideModalProps {
  onClose: () => void;
  onRunAutoDemo: () => void;
}

export const StudentVideoGuideModal: React.FC<StudentVideoGuideModalProps> = ({
  onClose,
  onRunAutoDemo,
}) => {
  return (
    <div
      className="fixed inset-0 bg-slate-950/32 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white/65 backdrop-blur-2xl border-2 border-white/85 rounded-[16px] shadow-[0_24px_60px_rgba(5,22,48,0.42)] overflow-hidden text-[#051630]"
      >
        <div className="px-6 py-4 bg-[#072B61]/85 backdrop-blur-xl text-white flex items-center justify-between border-b border-white/25">
          <div className="flex items-center gap-2.5">
            <PlayCircle className="w-5 h-5 text-[#38BDF8]" />
            <h2 className="text-lg font-extrabold drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
              Minh họa trực quan: Đo khối lượng riêng của vật rắn
            </h2>
          </div>
          <button data-hand-clickable="video-guide-close"
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="p-4 rounded-[12px] bg-white/52 backdrop-blur-md border-[1.5px] border-[#7DA4D9] grid grid-cols-3 gap-4 items-center text-center">
            {/* Hộp hình ảnh giữ nguyên độ nét (không mờ) */}
            <div className="p-3 rounded-[10px] bg-white border-[1.5px] border-[#88ADD8] flex flex-col items-center gap-1.5 shadow-xs">
              <EquipmentThumbnailSvg
                archetype="electronic-balance"
                className="w-20 h-20"
              />
              <div className="text-[13.5px] font-extrabold text-[#051630]">
                Bước 2: Cân vật rắn
              </div>
              <div className="text-[13px] font-mono font-extrabold text-[#1D63E8]">
                <MathFormula math="m = 66.25\text{ g}" />
              </div>
            </div>

            <div className="p-3 rounded-[10px] bg-white border-[1.5px] border-[#88ADD8] flex flex-col items-center gap-1.5 shadow-xs">
              <EquipmentThumbnailSvg
                archetype="graduated-cylinder"
                className="w-20 h-20"
              />
              <div className="text-[13.5px] font-extrabold text-[#051630]">
                Bước 3: Nhúng ngập nước
              </div>
              <div className="text-[13px] font-mono font-extrabold text-[#0369A1]">
                <MathFormula math="V = 74.5 - 50.0 = 24.5\text{ cm}^3" />
              </div>
            </div>

            <div className="p-3 rounded-[10px] bg-amber-100/80 backdrop-blur-md border-[1.5px] border-amber-500 flex flex-col items-center justify-center gap-1.5 h-full">
              <div className="text-[13.5px] font-extrabold text-[#051630]">
                Bước 4 & 5: Tính toán
              </div>
              <div className="text-[20px] font-mono font-extrabold text-[#051630]">
                <MathFormula math="\rho = \frac{m}{V}" />
              </div>
              <div className="text-[14px] font-mono font-extrabold text-[#15803D]">
                <MathFormula math="\rho = 2.70\text{ g/cm}^3\text{ (Nhom)}" />
              </div>
            </div>
          </div>

          <p className="text-[14px] font-bold text-[#0F294A] leading-relaxed">
            Em có thể tự tay kéo thả <strong>Vật rắn hình trụ bằng kim loại</strong> lên đĩa cân điện tử rồi nhúng vào ống đong 100 ml, hoặc bấm nút bên dưới để xem mô phỏng tự động trên bàn thí nghiệm 3D.
          </p>

          <div className="flex items-center justify-end gap-3">
            <button data-hand-clickable="video-guide-close"
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[9px] bg-white/80 hover:bg-white border border-[#7DA4D9] text-[14px] font-extrabold text-[#051630] cursor-pointer"
            >
              Đóng
            </button>
            <button data-hand-clickable="video-guide-demo"
              type="button"
              onClick={() => {
                onRunAutoDemo();
                onClose();
              }}
              className="px-5 py-2.5 rounded-[9px] bg-[#1D63E8] hover:bg-[#1552C7] text-white font-extrabold text-[14.5px] flex items-center gap-2 shadow-md cursor-pointer"
            >
              <PlayCircle className="w-4 h-4" />
              <span>Thực hiện mẫu trên bàn 3D</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
