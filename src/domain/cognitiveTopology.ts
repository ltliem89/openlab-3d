/**
 * OPENLAB 3D — COGNITIVE EPISTEMIC TOPOLOGY
 * 
 * Kiến trúc Topo Mạng Nơ-ron Tri thức Nhận thức 3 Tầng chuẩn GDPT 2018 & ViSEF
 * Thuyết kiến tạo nhận thức (Constructivism): 
 * Thiết bị vật lý (Tầng 1) -> Biến số thời gian thực (Tầng 2) -> Định luật bừng sáng Eureka (Tầng 3)
 */

export type EpistemicVariableType =
  | 'mass'              // m (g, kg)
  | 'volume'            // V (mL, cm³)
  | 'density'           // ρ (g/cm³, kg/m³)
  | 'voltage'           // U (V)
  | 'current'           // I (A, mA)
  | 'resistance'        // R (Ω)
  | 'force'             // F (N)
  | 'displacement'      // Δl (mm, cm)
  | 'spring_constant'   // k (N/m)
  | 'temperature'       // T (°C)
  | 'heat_quantity'     // Q (J)
  | 'incidence_angle'   // i (độ)
  | 'refraction_angle'  // r (độ)
  | 'refractive_index'; // n

export interface EpistemicVariableTag {
  id: string;                      // Ví dụ: 'VAR_MASS_BAL_0001'
  varType: EpistemicVariableType;
  symbol: string;                  // 'm', 'V', 'U', 'I', 'F', 'ρ'
  symbolLatex: string;             // '$m$', '$V$', '$U$', '$I$'
  nameVi: string;                  // 'Khối lượng', 'Thể tích chất lỏng'
  // Vòng 9 (2e): tên/đơn vị song ngữ — canvas hologram chọn theo lang.
  nameEn: string;                  // 'Sample mass', 'Displaced volume'
  unitVi: string;                  // 'g', 'mL', 'V', 'A', 'N'
  unitEn: string;                  // đơn vị SI giống vi (g, mL, V, A, N, cm, °C, °)
  value: number;                   // Giá trị số học thời gian thực
  formattedValue: string;          // '85.00'
  sourceInstanceId: string;        // ID thiết bị phát sinh biến số
  sourceAssetId: string;
  sourceDeviceNameVi: string;
  sourceDeviceNameEn: string;
  
  // Đo lường học ISO GUM
  uncertaintyTypeA: number;        // Sai số ngẫu nhiên
  uncertaintyTypeB: number;        // Sai số dụng cụ (ĐCNN / √3)
  expandedUncertainty: number;     // U (k=2, độ tin cậy 95%)
  isoGumText: string;              // '85.00 ± 0.05 g'
  
  // Trạng thái hiển thị 3D Hologram
  worldPositionM: [number, number, number];
  isActive: boolean;
  isFused: boolean;                // Đã được học sinh kéo thả hợp nhất chưa
}

export type EpistemicLawStatus = 'dormant' | 'synthesizing' | 'discovered';

export interface EpistemicLawDefinition {
  id: string;                      // 'LAW_DENSITY', 'LAW_OHM', 'LAW_ARCHIMEDES', 'LAW_HOOKE', 'LAW_SNELL'
  nameVi: string;                  // 'Định luật Khối lượng riêng'
  formulaLatex: string;            // '$\\rho = \\frac{m}{V}$'
  sgkFormula: string;              // 'D = m / V (Khối lượng riêng = Khối lượng / Thể tích)'
  gradeLevel: 'grade6' | 'grade8' | 'grade9';
  subject: 'physics' | 'chemistry' | 'general';
  requiredVariableTypes: EpistemicVariableType[];
  descriptionVi: string;
  eurekaExplanationVi: string;     // Ý nghĩa bừng sáng Eureka khi học sinh khám phá ra
  audioChimeType: 'eureka_triumph' | 'eureka_magic' | 'circuit_chime';
  status: EpistemicLawStatus;
  discoveredAt?: string;
  calculatedResult?: {
    symbol: string;
    value: number;
    unit: string;
    formatted: string;
  };
}

export interface SocraticMisconception {
  id: string;
  hazardTitleVi: string;
  // Vòng 11 (c): trường *En song song — modal Socrates chọn theo lang
  // (lang === 'en' && fieldEn ? fieldEn : fieldVi). QTI generator chỉ
  // đọc trường Vi nên pipeline QTI/SCORM không đổi một dòng nào.
  hazardTitleEn: string;
  triggerCondition: 'ammeter_parallel' | 'voltmeter_series' | 'heater_no_protection' | 'lamp_no_power' | 'cylinder_drop_heavy' | 'microscope_near_fire' | 'balance_no_tare' | 'meniscus_parallax';
  socraticQuestionVi: string;
  socraticQuestionEn: string;
  options: {
    id: string;
    answerTextVi: string;
    answerTextEn: string;
    isCorrectUnderstanding: boolean;
    socraticFeedbackVi: string;
    socraticFeedbackEn: string;
    correctiveActionVi: string;
    correctiveActionEn: string;
  }[];
  scientificInsightVi: string;
  scientificInsightEn: string;
}

// -------------------------------------------------------------
// DANH MỤC 5 ĐỊNH LUẬT BỪNG SÁNG CỐT LÕI (EUREKA LAWS)
// -------------------------------------------------------------
export const EPISTEMIC_LAWS_PRESET: EpistemicLawDefinition[] = [
  {
    id: 'LAW_DENSITY',
    nameVi: 'Định luật Khối lượng riêng',
    formulaLatex: '$\\rho = \\frac{m}{V}$',
    sgkFormula: 'D = m / V (KHTN 6 & 8)',
    gradeLevel: 'grade8',
    subject: 'physics',
    requiredVariableTypes: ['mass', 'volume'],
    descriptionVi: 'Khối lượng riêng của một chất là khối lượng của một đơn vị thể tích chất đó.',
    eurekaExplanationVi: 'Tuyệt vời! Em vừa tự tay hợp nhất Khối lượng (m) và Thể tích (V) thành một hằng số đặc trưng cho bản chất vật liệu: Khối lượng riêng (ρ)! Nhờ đó, em có thể nhận biết chính xác chất liệu là Nhôm, Đồng hay Nước!',
    audioChimeType: 'eureka_triumph',
    status: 'dormant'
  },
  {
    id: 'LAW_OHM',
    nameVi: 'Định luật Ohm cho đoạn mạch',
    formulaLatex: '$I = \\frac{U}{R}$',
    sgkFormula: 'I = U / R (KHTN 9)',
    gradeLevel: 'grade9',
    subject: 'physics',
    requiredVariableTypes: ['voltage', 'current'],
    descriptionVi: 'Cường độ dòng điện chạy qua dây dẫn tỉ lệ thuận với hiệu điện thế giữa hai đầu dây và tỉ lệ nghịch với điện trở của dây.',
    eurekaExplanationVi: 'Aha! Em vừa khám phá ra định luật nền tảng của điện học: Hiệu điện thế (U) đẩy các electron chuyển động tạo thành Dòng điện (I), và tỉ số U/I chính là Điện trở (R) cản trở dòng điện!',
    audioChimeType: 'circuit_chime',
    status: 'dormant'
  },
  {
    id: 'LAW_ARCHIMEDES',
    nameVi: 'Định luật Lực đẩy Archimedes',
    formulaLatex: '$F_A = \\rho \\cdot g \\cdot V$',
    sgkFormula: 'F_A = d · V (KHTN 8)',
    gradeLevel: 'grade8',
    subject: 'physics',
    requiredVariableTypes: ['volume', 'force'],
    descriptionVi: 'Một vật nhúng trong chất lỏng bị chất lỏng tác dụng một lực đẩy hướng thẳng đứng từ dưới lên trên, có độ lớn bằng trọng lượng phần chất lỏng bị vật chiếm chỗ.',
    eurekaExplanationVi: 'Eureka! Lực đẩy nâng vật lên đúng bằng trọng lượng phần nước bị tràn ra ngoài! Khối lượng riêng của chất lỏng càng lớn thì lực đẩy nâng vật càng mạnh!',
    audioChimeType: 'eureka_magic',
    status: 'dormant'
  },
  {
    id: 'LAW_HOOKE',
    nameVi: 'Định luật Hooke về biến dạng lò xo',
    formulaLatex: '$F = k \\cdot \\Delta l$',
    sgkFormula: 'F = k · Δl (KHTN 8)',
    gradeLevel: 'grade8',
    subject: 'physics',
    requiredVariableTypes: ['force', 'displacement'],
    descriptionVi: 'Trong giới hạn đàn hồi, độ lớn của lực đàn hồi của lò xo tỉ lệ thuận với độ biến dạng của lò xo.',
    eurekaExplanationVi: 'Chính xác! Lực đàn hồi tăng đều đặn theo độ dãn của lò xo. Hệ số góc của đường thẳng đồ thị chính là độ cứng k (N/m) của lò xo!',
    audioChimeType: 'eureka_triumph',
    status: 'dormant'
  },
  {
    id: 'LAW_SNELL',
    nameVi: 'Định luật khúc xạ ánh sáng (Snell)',
    formulaLatex: '$n_1 \\sin(i) = n_2 \\sin(r)$',
    sgkFormula: 'sin(i) / sin(r) = n2 / n1 (KHTN 9)',
    gradeLevel: 'grade9',
    subject: 'physics',
    requiredVariableTypes: ['incidence_angle', 'refraction_angle'],
    descriptionVi: 'Tia khúc xạ nằm trong mặt phẳng tới và ở phía bên kia pháp tuyến so với tia tới. Tỉ số giữa sin góc tới và sin góc khúc xạ là hằng số.',
    eurekaExplanationVi: 'Bừng sáng quy luật quang học! Khi ánh sáng đi từ không khí vào thủy tinh, vận tốc pha bị giảm tốc khiến tia sáng bị bẻ gãy khúc về phía pháp tuyến!',
    audioChimeType: 'eureka_magic',
    status: 'dormant'
  }
];

// -------------------------------------------------------------
// CÂY NGỘ NHẬN SOCRATES (MISCONCEPTION GRAPH)
// -------------------------------------------------------------
export const SOCRATIC_MISCONCEPTIONS_PRESET: SocraticMisconception[] = [
  {
    id: 'MISCONCEPTION_AMMETER_PARALLEL',
    hazardTitleVi: 'CẢNH BÁO NGUY HIỂM: Ampe kế mắc song song với nguồn điện!',
    hazardTitleEn: 'DANGER WARNING: Ammeter connected in parallel with the power source!',
    triggerCondition: 'ammeter_parallel',
    socraticQuestionVi: 'Thầy Socrates nhận thấy em đang mắc Ampe kế song song với nguồn điện hoặc bóng đèn. Em có nhớ Ampe kế có điện trở bên trong (R_A) như thế nào so với bóng đèn không?',
    socraticQuestionEn: 'Socrates notices you are connecting the ammeter in parallel with the power source or the lamp. Do you remember how the ammeter\'s internal resistance (R_A) compares with the lamp?',
    options: [
      {
        id: 'opt1',
        answerTextVi: 'Ampe kế có điện trở rất lớn, cản trở mọi dòng điện.',
        answerTextEn: 'The ammeter has a very large resistance, blocking all current.',
        isCorrectUnderstanding: false,
        socraticFeedbackVi: 'Chưa chính xác! Nếu Ampe kế có điện trở rất lớn, khi mắc nối tiếp để đo dòng, nó sẽ làm tắt ngấm cả mạch điện mất rồi!',
        socraticFeedbackEn: 'Not quite! If the ammeter had a very large resistance, connecting it in series to measure current would shut down the whole circuit!',
        correctiveActionVi: 'Hãy nhớ lại: Ampe kế được thiết kế có điện trở cực tiểu (R_A ≈ 0 Ω) để không làm ảnh hưởng đến mạch.',
        correctiveActionEn: 'Remember: an ammeter is designed with an extremely small resistance (R_A ≈ 0 Ω) so it does not disturb the circuit.'
      },
      {
        id: 'opt2',
        answerTextVi: 'Ampe kế có điện trở cực kỳ bé (gần bằng 0 Ω), giống như một sợi dây đồng.',
        answerTextEn: 'The ammeter has an extremely small resistance (nearly 0 Ω), like a copper wire.',
        isCorrectUnderstanding: true,
        socraticFeedbackVi: 'Rất thông minh! Chính vì điện trở cực bé nên nếu mắc song song với nguồn điện, toàn bộ electron sẽ ào qua Ampe kế gây ra hiện tượng ĐOẢN MẠCH (Short-Circuit), có thể làm cháy nổ thiết bị!',
        socraticFeedbackEn: 'Very smart! Because its resistance is so tiny, if it is connected in parallel with the power source, all the electrons will rush through the ammeter, causing a SHORT-CIRCUIT that can burn out the equipment!',
        correctiveActionVi: 'Quy tắc an toàn: Luôn luôn mắc Ampe kế NỐI TIẾP vào mạch điện, tuyệt đối không mắc song song!',
        correctiveActionEn: 'Safety rule: Always connect the ammeter IN SERIES in the circuit — never in parallel!'
      },
      {
        id: 'opt3',
        answerTextVi: 'Mắc thế nào cũng được vì đồng hồ điện tử tự điều chỉnh.',
        answerTextEn: 'Any connection works because the digital meter adjusts itself.',
        isCorrectUnderstanding: false,
        socraticFeedbackVi: 'Nguy hiểm! Định luật Ohm I = U/R không biến mất. Khi R ≈ 0, dòng điện I sẽ vọt lên vô cực làm nổ cầu chì bảo vệ.',
        socraticFeedbackEn: 'Danger! Ohm\'s law I = U/R does not disappear. When R ≈ 0, the current I shoots up toward infinity and blows the protective fuse.',
        correctiveActionVi: 'Ngắt nguồn điện ngay và chuyển que đo sang mắc nối tiếp.',
        correctiveActionEn: 'Disconnect the power source immediately and move the probes to a series connection.'
      }
    ],
    scientificInsightVi: 'Bản chất vật lý: Ampe kế lý tưởng có $R_A = 0\\,\\Omega$. Theo định luật Ohm, khi mắc song song trực tiếp với hiệu điện thế $U$, dòng điện qua đồng hồ $I = U/R_A \\to \\infty$, dẫn đến nguy cơ cháy cuộn dây và phá hủy linh kiện.',
    scientificInsightEn: 'The physics: an ideal ammeter has $R_A = 0\\,\\Omega$. By Ohm\'s law, when connected directly in parallel across the voltage $U$, the current through the meter $I = U/R_A \\to \\infty$, risking a burnt coil and destroyed components.'
  },
  {
    id: 'MISCONCEPTION_LAMP_NO_POWER',
    hazardTitleVi: 'Đèn chiếu quang học không phát sáng!',
    hazardTitleEn: 'The optical lamp is not lighting up!',
    triggerCondition: 'lamp_no_power',
    socraticQuestionVi: 'Bóng đèn halogen trên ray quang học vẫn chưa sáng. Theo em, để sợi đốt vonfram phát ra chùm tia sáng trắng, đèn cần điều kiện gì?',
    socraticQuestionEn: 'The halogen lamp on the optical bench still does not light up. What does the lamp need for its tungsten filament to emit a beam of white light?',
    options: [
      {
        id: 'opt1',
        answerTextVi: 'Chỉ cần gạt công tắc trên thân đèn là đèn tự sáng nhờ pin bên trong.',
        answerTextEn: 'Just flip the switch on the lamp body and it lights up by itself from its built-in battery.',
        isCorrectUnderstanding: false,
        socraticFeedbackVi: 'Đèn chiếu quang học chuẩn thí nghiệm không chứa pin bên trong để tránh rò rỉ axit và đảm bảo công suất quang học lớn.',
        socraticFeedbackEn: 'The standard lab optical lamp has no built-in battery, to avoid acid leakage and to guarantee high optical power.',
        correctiveActionVi: 'Em hãy kéo Hộp Nguồn điện DC (3V-12V) lên bàn và cắm 2 dây dẫn bắp chuối Ø4mm vào đèn nhé!',
        correctiveActionEn: 'Drag the DC Power Supply box (3V–12V) onto the bench and plug the two Ø4 mm banana cables into the lamp!'
      },
      {
        id: 'opt2',
        answerTextVi: 'Cần nối 2 dây cáp vào Hộp Nguồn điện DC (6V-12V) và bật công tắc nguồn.',
        answerTextEn: 'Connect the 2 cables to the DC Power Supply box (6V–12V) and switch the power on.',
        isCorrectUnderstanding: true,
        socraticFeedbackVi: 'Chính xác! Đèn cần dòng điện khép kín từ Hộp nguồn để cấp hiệu điện thế đủ vượt ngưỡng phát quang (U ≥ 2.5V).',
        socraticFeedbackEn: 'Exactly! The lamp needs a closed current loop from the power supply to provide enough voltage to pass the light-emission threshold (U ≥ 2.5 V).',
        correctiveActionVi: 'Bật công tắc nguồn điện để chùm tia sáng chiếu qua các thấu kính!',
        correctiveActionEn: 'Switch on the power supply so the light beam shines through the lenses!'
      }
    ],
    scientificInsightVi: 'Bản chất mạch kín: Đèn halogen là tải tiêu thụ điện. Cần có nguồn cấp điện áp hiệu dụng $U$ thỏa mãn $P = U \\cdot I$ để nung nóng tim vonfram lên $2500^\\circ\\text{C}$ phát quang phổ liên tục.',
    scientificInsightEn: 'The physics of a closed circuit: a halogen lamp is an electrical load. It needs a supply voltage $U$ satisfying $P = U \\cdot I$ to heat the tungsten filament to $2500^\\circ\\text{C}$ so it emits a continuous spectrum.'
  },
  {
    id: 'MISCONCEPTION_MICROSCOPE_NEAR_FIRE',
    hazardTitleVi: 'CẢNH BÁO: Kính hiển vi đặt quá sát ngọn lửa đèn cồn!',
    hazardTitleEn: 'WARNING: The microscope is placed too close to the alcohol lamp flame!',
    triggerCondition: 'microscope_near_fire',
    socraticQuestionVi: 'Khoảng cách giữa ngọn lửa đèn cồn và kính hiển vi hiện dưới 35 cm. Em có biết nhiệt độ ngọn lửa đèn cồn là bao nhiêu và tác động thế nào đến thấu kính quang học không?',
    socraticQuestionEn: 'The distance between the alcohol lamp flame and the microscope is now under 35 cm. Do you know how hot an alcohol lamp flame is and how it affects optical lenses?',
    options: [
      {
        id: 'opt1',
        answerTextVi: 'Ngọn lửa đèn cồn chỉ ấm khoảng 40°C nên không ảnh hưởng gì.',
        answerTextEn: 'An alcohol flame is only about 40°C warm, so it does nothing.',
        isCorrectUnderstanding: false,
        socraticFeedbackVi: 'Sai lầm phổ biến! Ngọn lửa cồn cháy với nhiệt độ từ 600°C đến 800°C!',
        socraticFeedbackEn: 'A common mistake! An alcohol flame burns at 600°C to 800°C!',
        correctiveActionVi: 'Hãy kéo ngay đèn cồn ra xa kính hiển vi tối thiểu 50 cm.',
        correctiveActionEn: 'Pull the alcohol lamp away from the microscope right now, at least 50 cm.'
      },
      {
        id: 'opt2',
        answerTextVi: 'Nhiệt độ ngọn lửa 600-800°C sẽ làm nứt vỡ thấu kính quang học DIN và cháy tiêu bản tế bào.',
        answerTextEn: 'The 600–800°C flame will crack the DIN optical lenses and burn the cell specimen.',
        isCorrectUnderstanding: true,
        socraticFeedbackVi: 'Rất chính xác! Các hệ thấu kính quang học được gắn bằng keo quang học Canada Balsam chuyên dụng, nhiệt độ cao sẽ làm chảy keo và rạn nứt thấu kính.',
        socraticFeedbackEn: 'Exactly right! The optical lens systems are bonded with Canada Balsam optical cement — high temperatures melt the cement and crack the lenses.',
        correctiveActionVi: 'Giữ đèn cồn cách xa các thiết bị quang học và điện tử ít nhất 50 cm.',
        correctiveActionEn: 'Keep the alcohol lamp at least 50 cm away from optical and electronic equipment.'
      }
    ],
    scientificInsightVi: 'Nhiệt động học & Vật liệu: Bức xạ nhiệt hồng ngoại từ ngọn lửa đèn cồn ($T \\approx 700^\\circ\\text{C}$) gây ứng suất nhiệt không đồng đều trên thủy tinh thấu kính DIN 58145, dẫn đến nứt vỡ giòn do dãn nở nhiệt bất đối xứng.',
    scientificInsightEn: 'Thermodynamics & materials: infrared radiation from the alcohol flame ($T \\approx 700^\\circ\\text{C}$) causes uneven thermal stress on DIN 58145 lens glass, leading to brittle fracture from asymmetric thermal expansion.'
  },
  {
    id: 'MISCONCEPTION_VOLTMETER_SERIES',
    hazardTitleVi: 'CẢNH BÁO: Vôn kế đang mắc nối tiếp vào mạch điện!',
    hazardTitleEn: 'WARNING: The voltmeter is connected in series in the circuit!',
    triggerCondition: 'voltmeter_series',
    socraticQuestionVi: 'Thầy Socrates nhận thấy em đang mắc Vôn kế nối tiếp với bóng đèn tải. Em có nhớ Vôn kế lý tưởng có điện trở trong (R_V) như thế nào không?',
    socraticQuestionEn: 'Socrates notices you are connecting the voltmeter in series with the load lamp. Do you remember how the ideal voltmeter\'s internal resistance (R_V) behaves?',
    options: [
      {
        id: 'v_opt1',
        answerTextVi: 'Vôn kế có điện trở rất nhỏ (gần bằng 0 Ω) để dòng điện chạy qua dễ dàng.',
        answerTextEn: 'The voltmeter has a very small resistance (nearly 0 Ω) so current flows through it easily.',
        isCorrectUnderstanding: false,
        socraticFeedbackVi: 'Nhầm lẫn với Ampe kế rồi em! Nếu Vôn kế có R ≈ 0 thì khi mắc song song hai cực nguồn sẽ bị đoản mạch ngay!',
        socraticFeedbackEn: 'You are confusing it with the ammeter! If the voltmeter had R ≈ 0, connecting it in parallel across the source terminals would short-circuit it at once!',
        correctiveActionVi: 'Vôn kế có điện trở cực kỳ lớn (hàng triệu Ohm) để không làm suy giảm dòng điện trong mạch.',
        correctiveActionEn: 'A voltmeter has an extremely large resistance (millions of ohms) so it does not reduce the current in the circuit.'
      },
      {
        id: 'v_opt2',
        answerTextVi: 'Vôn kế có điện trở vô cùng lớn (R_V → ∞), nên khi mắc nối tiếp sẽ chặn gần như toàn bộ dòng điện khiến đèn không sáng.',
        answerTextEn: 'The voltmeter has an enormous resistance (R_V → ∞), so in series it blocks almost all current and the lamp cannot light.',
        isCorrectUnderstanding: true,
        socraticFeedbackVi: 'Tuyệt vời! Do R_V vô cùng lớn nên theo định luật Ohm: I = U / (R_tai + R_V) ≈ 0 A, bóng đèn không thể phát sáng.',
        socraticFeedbackEn: 'Wonderful! Because R_V is enormous, by Ohm\'s law: I = U / (R_load + R_V) ≈ 0 A, so the lamp cannot light up.',
        correctiveActionVi: 'Quy tắc chuẩn: Luôn mắc Vôn kế SONG SONG với hai đầu đoạn mạch hoặc linh kiện cần đo hiệu điện thế!',
        correctiveActionEn: 'Standard rule: always connect the voltmeter IN PARALLEL across the two ends of the circuit section or component whose voltage you want to measure!'
      }
    ],
    scientificInsightVi: 'Bản chất mạch điện: Vôn kế lý tưởng có $R_V \\to \\infty$. Mắc nối tiếp sẽ biến mạch thành mạch hở ($I \\approx 0\\text{ A}$), toàn bộ hiệu điện thế nguồn rơi trên hai đầu vôn kế ($U_V \\approx U_{\\text{nguon}}$).',
    scientificInsightEn: 'The physics: an ideal voltmeter has $R_V \\to \\infty$. Connecting it in series turns the circuit into an open circuit ($I \\approx 0\\text{ A}$), with the whole source voltage dropping across the voltmeter ($U_V \\approx U_{\\text{source}}$).'
  },
  {
    id: 'MISCONCEPTION_HEATER_NO_PROTECTION',
    hazardTitleVi: 'CẢNH BÁO NGUY HIỂM: Đun cốc thủy tinh không có lưới tản nhiệt!',
    hazardTitleEn: 'DANGER WARNING: Heating a glass beaker without a heat-diffusion gauze!',
    triggerCondition: 'heater_no_protection',
    socraticQuestionVi: 'Cốc thủy tinh chứa nước đang được đặt trực tiếp lên ngọn lửa đèn cồn mà không có lưới amiăng tản nhiệt. Hiện tượng vật lý gì nguy hiểm có thể xảy ra?',
    socraticQuestionEn: 'A glass beaker of water is being placed directly on the alcohol lamp flame with no asbestos gauze to diffuse the heat. What dangerous physical phenomenon could happen?',
    options: [
      {
        id: 'h_opt1',
        answerTextVi: 'Không có vấn đề gì vì thủy tinh chịu nhiệt Borosilicate không bao giờ vỡ.',
        answerTextEn: 'Nothing is wrong because Borosilicate heat-resistant glass never breaks.',
        isCorrectUnderstanding: false,
        socraticFeedbackVi: 'Nguy hiểm! Dù là thủy tinh Borosilicate chịu nhiệt, việc đốt tập trung vào một điểm nhỏ vẫn gây ứng suất nhiệt cục bộ cực lớn!',
        socraticFeedbackEn: 'Danger! Even Borosilicate heat-resistant glass suffers huge local thermal stress when heat is concentrated on one small spot!',
        correctiveActionVi: 'Luôn luôn lót tấm lưới amiăng lên trên kiềng sắt trước khi đặt cốc đun.',
        correctiveActionEn: 'Always place an asbestos gauze on the iron tripod before putting the beaker on to heat.'
      },
      {
        id: 'h_opt2',
        answerTextVi: 'Nhiệt độ tập trung quá mức tại đáy gây sốc nhiệt và dãn nở không đồng đều, làm nứt vỡ cốc thủy tinh và tràn nước sôi.',
        answerTextEn: 'Excessive heat concentrated at the bottom causes thermal shock and uneven expansion, cracking the glass beaker and spilling boiling water.',
        isCorrectUnderstanding: true,
        socraticFeedbackVi: 'Rất chính xác! Lưới amiăng có vai trò phân tán dòng nhiệt đối lưu đều khắp đáy cốc, triệt tiêu gradient nhiệt độ cục bộ.',
        socraticFeedbackEn: 'Exactly right! The asbestos gauze spreads the convection heat flow evenly across the bottom of the beaker, removing local temperature gradients.',
        correctiveActionVi: 'Đặt lưới kim loại / amiăng tản nhiệt lên kiềng sắt trước khi bật ngọn lửa đèn cồn.',
        correctiveActionEn: 'Place a metal / asbestos heat-diffusion gauze on the iron tripod before lighting the alcohol flame.'
      }
    ],
    scientificInsightVi: 'Nhiệt học & Gradient nhiệt: Thủy tinh dẫn nhiệt kém ($k \\approx 1.2\\text{ W/(m}\\cdot\\text{K)}$). Ngọn lửa điểm tạo chênh lệch nhiệt độ lớn $\\nabla T > 200\\text{ K/cm}$, sinh ứng suất kéo nhiệt $\\sigma = \\frac{E \\alpha \\Delta T}{1 - \\nu}$ vượt quá giới hạn bền uốn gây nứt giòn.',
    scientificInsightEn: 'Heat & temperature gradients: glass conducts heat poorly ($k \\approx 1.2\\text{ W/(m}\\cdot\\text{K)}$). A point flame creates a large temperature difference $\\nabla T > 200\\text{ K/cm}$, producing thermal tensile stress $\\sigma = \\frac{E \\alpha \\Delta T}{1 - \\nu}$ that exceeds the bending strength and causes brittle cracking.'
  },
  {
    id: 'MISCONCEPTION_CYLINDER_DROP_HEAVY',
    hazardTitleVi: 'CẢNH BÁO THAO TÁC: Thả rơi tự do vật nặng vào đáy ống đong!',
    hazardTitleEn: 'OPERATION WARNING: Dropping a heavy object freely into the bottom of the measuring cylinder!',
    triggerCondition: 'cylinder_drop_heavy',
    socraticQuestionVi: 'Thả rơi tự do một khối kim loại đặc từ miệng ống đong thẳng đứng xuống đáy chứa nước có thể dẫn đến hậu quả gì?',
    socraticQuestionEn: 'Dropping a solid metal block freely from the mouth of a vertical measuring cylinder straight down to the water-filled bottom could lead to what consequence?',
    options: [
      {
        id: 'c_opt1',
        answerTextVi: 'Nước sẽ giảm xóc hoàn toàn nên thả từ độ cao nào cũng an toàn tuyệt đối.',
        answerTextEn: 'The water will cushion it completely, so dropping from any height is absolutely safe.',
        isCorrectUnderstanding: false,
        socraticFeedbackVi: 'Sai lầm! Chiều cao cột nước trong ống đong thí nghiệm chỉ vài xentimét, lực cản nhớt không đủ hãm xung lượng va chạm của khối kim loại nặng!',
        socraticFeedbackEn: 'Wrong! The water column in a lab measuring cylinder is only a few centimetres high — viscous drag is not enough to slow the impact momentum of a heavy metal block!',
        correctiveActionVi: 'Nghiêng ống đong và trượt nhẹ nhàng mẫu vật dọc theo thành ống.',
        correctiveActionEn: 'Tilt the measuring cylinder and slide the specimen gently down along the wall.'
      },
      {
        id: 'c_opt2',
        answerTextVi: 'Xung lượng va chạm cơ học giữa khối kim loại và đáy thủy tinh sẽ làm vỡ thủng đáy ống đong.',
        answerTextEn: 'The mechanical impact impulse between the metal block and the glass bottom will crack and puncture the bottom of the cylinder.',
        isCorrectUnderstanding: true,
        socraticFeedbackVi: 'Thao tác chuẩn phòng thí nghiệm! Luôn nghiêng ống đong khoảng 45° rồi thả nhẹ cho vật trượt từ từ dọc theo thành ống chìm vào nước.',
        socraticFeedbackEn: 'Standard lab practice! Always tilt the measuring cylinder about 45° and let the object slide slowly down the wall into the water.',
        correctiveActionVi: 'Nghiêng ống đong 45 độ, cho mẫu vật trượt êm dọc theo thành ống xuống đáy.',
        correctiveActionEn: 'Tilt the measuring cylinder 45 degrees and let the specimen slide gently along the wall to the bottom.'
      }
    ],
    scientificInsightVi: 'Cơ học va chạm xung lượng: Khối lượng $m$ rơi tự do độ cao $h$ tích lũy động lượng $p = m \\sqrt{2gh}$. Thời gian va chạm tiếp xúc cứng $\\Delta t \\approx 1\\text{ ms}$ tạo xung lực cực đại $F_{\\text{impact}} = \\frac{\\Delta p}{\\Delta t} \\gg 100\\text{ N}$, phá vỡ ứng suất nén của thủy tinh silicat.',
    scientificInsightEn: 'Impact momentum mechanics: a mass $m$ falling freely from height $h$ accumulates momentum $p = m \\sqrt{2gh}$. The hard-contact impact time $\\Delta t \\approx 1\\text{ ms}$ creates a peak impact force $F_{\\text{impact}} = \\frac{\\Delta p}{\\Delta t} \\gg 100\\text{ N}$, breaking the compressive strength of silicate glass.'
  },
  {
    id: 'MISCONCEPTION_BALANCE_NO_TARE',
    hazardTitleVi: 'CẢNH BÁO ĐO SAI: Chưa trừ bì mà đã đọc khối lượng!',
    hazardTitleEn: 'MEASUREMENT WARNING: Reading the mass before taring!',
    triggerCondition: 'balance_no_tare',
    socraticQuestionVi: 'Cân đang hiện 85 g khi cốc đã có mẫu bên trong — vì sao con số này chưa phải là khối lượng của mẫu? Gợi ý: khối lượng tịnh m_tịnh = m_tổng − m_bì (WF-01 bước 3 dùng đúng công thức này).',
    socraticQuestionEn: 'The balance reads 85 g with the beaker and sample on it — why is this number not yet the mass of the sample? Hint: net mass m_net = m_total − m_tare (WF-01 step 3 uses exactly this formula).',
    options: [
      {
        id: 't_opt1',
        answerTextVi: 'Số trên cân là khối lượng mẫu luôn, không cần trừ gì.',
        answerTextEn: 'The number on the balance is the sample mass — nothing needs to be subtracted.',
        isCorrectUnderstanding: false,
        socraticFeedbackVi: 'Sai lầm! Số trên cân là khối lượng TỔNG — gồm cả vỏ cốc/lọ chứa mẫu, chưa phải khối lượng tịnh của mẫu.',
        socraticFeedbackEn: 'Wrong! The number on the balance is the TOTAL mass — it includes the beaker/jar holding the sample, not just the net mass of the sample.',
        correctiveActionVi: 'Bấm TARE khi chỉ có cốc/lọ đang trên đĩa, đợi màn hình về 0.00 g rồi mới cho mẫu vào.',
        correctiveActionEn: 'Press TARE while only the beaker/jar is on the pan, wait for the display to return to 0.00 g, then add the sample.'
      },
      {
        id: 't_opt2',
        answerTextVi: 'Phải bấm TARE khi chỉ có vật chứa trên đĩa, để cân trừ khối lượng bì và chỉ hiện khối lượng tịnh.',
        answerTextEn: 'Press TARE while only the container is on the pan, so the balance subtracts the tare mass and shows only the net mass.',
        isCorrectUnderstanding: true,
        socraticFeedbackVi: 'Chính xác! Bấm TARE khi đĩa chỉ có vật chứa sẽ đặt điểm 0 mới của cân tại đúng khối lượng bì, nên số hiển thị sau đó chính là khối lượng tịnh của mẫu.',
        socraticFeedbackEn: 'Exactly! Pressing TARE with only the container on the pan sets the balance\'s new zero point at exactly the tare mass, so the number shown afterwards is the net mass of the sample.',
        correctiveActionVi: 'Bấm TARE khi cốc/lọ đang trên đĩa, đợi màn hình về 0.00 g rồi mới cho mẫu vào.',
        correctiveActionEn: 'Press TARE while the beaker/jar is on the pan, wait for the display to return to 0.00 g, then add the sample.'
      },
      {
        id: 't_opt3',
        answerTextVi: 'Cứ trừ khối lượng vỏ cốc in trên nhãn là xong.',
        answerTextEn: 'Just subtract the container mass printed on the label and you are done.',
        isCorrectUnderstanding: false,
        socraticFeedbackVi: 'Sai lầm! Khối lượng thực tế của cốc/lọ không bằng con số in trên nhãn (sai số chế tạo, cốc đã mài mòn hoặc dính cặn) — phải tare bằng chính chiếc cân đang dùng.',
        socraticFeedbackEn: 'Wrong! The real mass of a beaker/jar does not equal the number printed on the label (manufacturing tolerance, worn glass or residue) — you must tare with the actual balance you are using.',
        correctiveActionVi: 'Bấm TARE khi cốc/lọ đang trên đĩa, đợi màn hình về 0.00 g rồi mới cho mẫu vào.',
        correctiveActionEn: 'Press TARE while the beaker/jar is on the pan, wait for the display to return to 0.00 g, then add the sample.'
      }
    ],
    scientificInsightVi: 'Cân điện tử đo tổng lực nén lên loadcell rồi quy đổi ra khối lượng: m_hiển thị = m_tổng − m_bì. Nếu không bấm TARE, số đọc lệch một sai số hệ thống đúng bằng khối lượng bì — ví dụ cốc thủy tinh ~85 g thì khối lượng mẫu đọc được sẽ thừa đúng ~85 g.',
    scientificInsightEn: 'An electronic balance measures the total compressive force on the load cell and converts it to mass: m_displayed = m_total − m_tare. If you do not press TARE, the reading is off by a systematic error exactly equal to the tare mass — for example, a glass beaker of ~85 g makes the sample mass read ~85 g too high.'
  },
  {
    id: 'MISCONCEPTION_MENISCUS_PARALLAX',
    hazardTitleVi: 'CẢNH BÁO ĐỌC SAI: Mắt chưa ngang đáy mặt cong Meniscus!',
    hazardTitleEn: 'READING WARNING: Your eyes are not level with the bottom of the meniscus!',
    triggerCondition: 'meniscus_parallax',
    socraticQuestionVi: 'Em vừa xác nhận số đọc ở ống đong trong khi tia nhìn chếch xuống so với phương ngang. Vì sao số đọc này lệch khỏi thể tích thật? Gợi ý: sai số thị sai $\\Delta V = \\pi R^3 \\tan\\theta$ với R = 13,5 mm.',
    socraticQuestionEn: 'You just confirmed a reading on the measuring cylinder while your line of sight was tilted down from the horizontal. Why does this reading differ from the true volume? Hint: the parallax error $\\Delta V = \\pi R^3 \\tan\\theta$ with R = 13.5 mm.',
    options: [
      {
        id: 'm_opt1',
        answerTextVi: 'Nhìn từ trên xuống vẫn đọc đúng vì vạch chia rõ.',
        answerTextEn: 'Looking down from above still reads correctly because the graduations are clear.',
        isCorrectUnderstanding: false,
        socraticFeedbackVi: 'Sai lầm! Tia nhìn xiên chiếu mặt cong lên cao hơn vị trí thật nên em đọc thừa thể tích.',
        socraticFeedbackEn: 'Wrong! A slanted line of sight projects the meniscus higher than its real position, so you read too much volume.',
        correctiveActionVi: 'Hạ camera xuống ngang mực nước rồi bấm "Xác nhận số đọc" lại.',
        correctiveActionEn: 'Lower the camera to water level and press "Confirm reading" again.'
      },
      {
        id: 'm_opt2',
        answerTextVi: 'Phải đặt mắt ngang đáy mặt cong, tia nhìn vuông góc thành ống thì mới đọc đúng vạch.',
        answerTextEn: 'You must put your eyes level with the bottom of the meniscus, with the line of sight perpendicular to the cylinder wall, to read the correct mark.',
        isCorrectUnderstanding: true,
        socraticFeedbackVi: 'Chính xác! Chỉ khi tia nhìn vuông góc với thành ống và ngang đáy mặt cong thì vạch đọc mới trùng thể tích thật.',
        socraticFeedbackEn: 'Exactly! Only when the line of sight is perpendicular to the cylinder wall and level with the bottom of the meniscus does the mark you read match the true volume.',
        correctiveActionVi: 'Hạ camera/xoay góc nhìn xuống ngang mực nước rồi bấm "Xác nhận số đọc" lại.',
        correctiveActionEn: 'Lower the camera / rotate the view down to water level and press "Confirm reading" again.'
      },
      {
        id: 'm_opt3',
        answerTextVi: 'Cứ đọc vạch cao nhất của mặt cong là đúng.',
        answerTextEn: 'Just read the highest mark of the meniscus and it is correct.',
        isCorrectUnderstanding: false,
        socraticFeedbackVi: 'Sai lầm! Với nước (mặt cong lõm) phải đọc đáy mặt cong, không phải mép trên.',
        socraticFeedbackEn: 'Wrong! With water (a concave meniscus) you must read the BOTTOM of the meniscus, not its upper edge.',
        correctiveActionVi: 'Đặt mắt ngang đáy mặt cong (điểm thấp nhất của mặt nước) rồi đọc vạch.',
        correctiveActionEn: 'Put your eyes level with the bottom of the meniscus (the lowest point of the water surface) and read the mark.'
      }
    ],
    scientificInsightVi: 'Bản chất thị sai: $\\Delta V = \\pi R^3 \\tan\\theta$ với R = 13,5 mm. Ở góc nhìn $\\theta = 8^\\circ$, $\\Delta V \\approx 1,09$ ml — đã vượt ĐCNN ±1 ml của ống đong. Chỉ khi $|\\theta| < 7,5^\\circ$ thì sai số mới nhỏ hơn ĐCNN và số đọc được chấp nhận. Phạm vi: nước/dung dịch nước (mặt cong lõm); thủy ngân (mặt cong lồi, đọc đỉnh) ngoài phạm vi.',
    scientificInsightEn: 'The physics of parallax: $\\Delta V = \\pi R^3 \\tan \\theta$ with R = 13.5 mm. At a viewing angle of $\\theta = 8^\\circ$, $\\Delta V \\approx 1.09$ ml — already above the cylinder\'s least count of ±1 ml. Only when $|\\theta| < 7.5^\\circ$ is the error smaller than the least count and the reading accepted. Scope: water / aqueous solutions (concave meniscus); mercury (convex meniscus, read the top) is out of scope.'
  }
];
