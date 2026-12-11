/**
 * OPENLAB 3D — CIRCUIT & ELECTRICAL SCIENTIFIC SOLVER
 * Formulations:
 * - Ohm's Law: $I = \frac{U}{R + r_{in}}$
 * - Kirchhoff Current and Voltage Laws: $\sum I_{in} = \sum I_{out}$, $\sum U = 0$
 * - Lamp Filament Ignition: Tungsten thermal incandescence $U \ge 2.5\text{ V}$
 * - Physical Cable Reach: $L \le 0.70\text{ m}$
 * - DMM Multimeter Metrology: DCV, DCA, OHM with open-circuit OL handling
 */

import { SolverInput, SolverResult } from './types';
import { MetrologyEngine } from './MetrologyEngine';

export const MAX_ELECTRICAL_CABLE_LENGTH_M = 0.70;
export const LAMP_IGNITION_THRESHOLD_VOLTAGE_V = 2.5;

export interface CircuitDerivedOutputs {
  isCircuitClosed: boolean;
  isCablesConnected: boolean;
  cableDistanceM: number;
  isWithinMaxReach: boolean;
  psuPoweredOn: boolean;
  lampSwitchOn: boolean;
  voltageSettingV: number;
  voltageAtLampV: number;
  internalResistanceOhms: number;
  voltageSagVolts: number;
  currentAmperes: number;
  lampPowerWatts: number;
  isLampLit: boolean;
  relativeIllumination: number; // 0.0 .. 1.0
  dmmReading: string;
  reasonVi: string;
}

export class CircuitSolver {
  public static readonly SOLVER_ID = 'CIRCUIT-SOLVER-V1';
  public static readonly VERSION = '1.0.0';

  public static solve(input: SolverInput): SolverResult<CircuitDerivedOutputs> {
    const { state, topology } = input;
    const warnings: string[] = [];
    const errors: string[] = [];

    // Vòng 66 (C2, QĐ-29): FAIL-CLOSED — thiếu thông tin dây = mạch hở.
    // Trước đây mặc định "coi như đã cắm" (dây 0,35 m, isCablesConnected
    // true, điện áp bịa 12 V) khiến inspector báo đèn sáng + số đo giả khi
    // state trống (V-6). Nay chỉ coi là đã cắm khi state khai báo tường
    // minh (inspector nạp trạng thái dây thật từ reconcile qua topology,
    // engine ánh xạ vào state — xem DeviceControlEngine).
    const wirePosConnected = state.wirePosConnected ?? (state.isCablesConnected === true);
    const wireNegConnected = state.wireNegConnected ?? (state.isCablesConnected === true);
    const areBothWiresPlugged = state.isCablesConnected === true && Boolean(wirePosConnected) && Boolean(wireNegConnected);
    // Khoảng cách dây chỉ có nghĩa khi đã khai báo nối dây: đã nối mà
    // thiếu số đo thì giữ 0,35 m (caller thật luôn truyền số đo thật);
    // chưa khai báo nối thì tầm với không cứu được mạch (Infinity).
    const cableDistanceM = topology?.cableDistanceM ?? (state.isCablesConnected === true ? 0.35 : Number.POSITIVE_INFINITY);
    const isWithinMaxReach = cableDistanceM <= MAX_ELECTRICAL_CABLE_LENGTH_M;
    const isCablesConnected = areBothWiresPlugged && isWithinMaxReach;

    // psuPoweredOn tường minh thắng isPoweredOn: trên instance đèn,
    // isPoweredOn là công tắc đèn (P01), không phải trạng thái PSU —
    // inspector truyền trạng thái PSU thật qua topology.circuitPsuOn.
    const psuPoweredOn = Boolean(state.psuPoweredOn ?? state.isPoweredOn ?? false);
    const lampSwitchOn = state.lampSwitchOn !== false && state.isLampSwitchOn !== false;
    const voltageSettingV =
      typeof state.voltageSetting === 'number' && Number.isFinite(state.voltageSetting)
        ? Math.max(0.0, state.voltageSetting)
        : typeof state.voltageStepV === 'number' && Number.isFinite(state.voltageStepV)
          ? Math.max(0.0, state.voltageStepV)
          : typeof state.supplyVoltageV === 'number' && Number.isFinite(state.supplyVoltageV)
            ? Math.max(0.0, state.supplyVoltageV)
            : typeof state.voltageV === 'number' && Number.isFinite(state.voltageV)
              ? Math.max(0.0, state.voltageV)
              : typeof state.outputVoltageV === 'number' && Number.isFinite(state.outputVoltageV)
                ? Math.max(0.0, state.outputVoltageV)
                : 0.0; // V66 fail-closed: không bịa 12 V khi state không có trường điện áp nguồn

    let isCircuitClosed = false;
    let voltageAtLampV = 0.0;
    let currentAmperes = 0.0;
    let lampPowerWatts = 0.0;
    let isLampLit = false;
    let relativeIllumination = 0.0;
    let reasonVi = '';

    if (!isCablesConnected) {
      if (!areBothWiresPlugged) {
        // V66: chưa khai báo cắm dây (kể cả state trống) -> mạch hở,
        // không suy diễn "vượt tầm với" từ khoảng cách Infinity.
        reasonVi = 'Dây dẫn điện chưa được cắm nối giữa nguồn và phụ tải (Mạch hở)';
      } else {
        reasonVi = `Khoảng cách giữa nguồn và đèn (${cableDistanceM.toFixed(2)} m) vượt quá chiều dài dây (${MAX_ELECTRICAL_CABLE_LENGTH_M.toFixed(2)} m) -> Tuột dây`;
        warnings.push('CABLE_OVER_REACH');
      }
    } else {
      isCircuitClosed = true;

      if (!psuPoweredOn) {
        reasonVi = 'Nguồn điện đang tắt (Công tắc nguồn OFF)';
      } else if (!lampSwitchOn) {
        reasonVi = 'Công tắc trên vỏ đèn đang ngắt (Công tắc đèn OFF)';
      } else {
        // Cả nguồn và đèn đều bật, mạch kín
        // Tính toán nội trở nguồn r và điện trở đường dây theo tiêu chuẩn Hermes P5
        const internalResistanceOhms = Math.max(0.0, Number(state.internalResistanceOhms ?? (state.enableRealisticSag ? 0.5 : 0.0)));
        const wireResistanceOhms = Math.max(0.0, Number(state.wireResistanceOhms ?? (state.enableRealisticSag ? 0.08 : 0.0)));

        // Hỗ trợ điện trở phi tuyến Vonfram theo nhiệt độ dây tóc R(T) nếu có
        let lampResistanceOhms = 12.0; // Danh định 12V / 12W -> 1A tại cân bằng nhiệt
        if (typeof state.lampResistanceOhms === 'number' && state.lampResistanceOhms > 0) {
          lampResistanceOhms = state.lampResistanceOhms;
        } else if (typeof state.filamentTemperatureK === 'number') {
          const T0 = 293.15;
          const deltaT = Math.max(-100.0, state.filamentTemperatureK - T0);
          lampResistanceOhms = Math.max(0.2, 1.0 * (1.0 + 4.5e-3 * deltaT + 1.0e-6 * deltaT * deltaT));
        }

        const totalResistanceOhms = Math.max(1e-4, lampResistanceOhms + internalResistanceOhms + wireResistanceOhms);
        const rawCurrentA = voltageSettingV / totalResistanceOhms;
        // Bảo vệ quá dòng (OCP 25.0 A mặc định hoặc tùy chỉnh theo state.ocpThresholdAmps)
        // Cho phép dòng điện tuân thủ chính xác Định luật Ohm toàn mạch U = E - I*r (đạt 19.67 A khi đoản mạch r=0.6 Ohm)
        const maxCurrentOCP = Number(state.ocpThresholdAmps ?? 25.0);
        const enforceOCP = state.enforceOCP !== false;
        if (rawCurrentA > maxCurrentOCP) {
          currentAmperes = enforceOCP ? maxCurrentOCP : rawCurrentA;
          warnings.push('OVERCURRENT_PROTECTION_TRIPPED');
          reasonVi = `CẢNH BÁO QUÁ DÒNG (OCP > ${maxCurrentOCP.toFixed(1)} A): Mạch tự ngắt bảo vệ đoản mạch!`;
        } else {
          currentAmperes = rawCurrentA;
        }
        voltageAtLampV = Math.max(0.0, currentAmperes * lampResistanceOhms);
        const voltageSagVolts = Math.max(0.0, voltageSettingV - voltageAtLampV);
        lampPowerWatts = Math.max(0.0, voltageAtLampV * currentAmperes);

        if (rawCurrentA <= maxCurrentOCP || !enforceOCP) {
          if (voltageAtLampV < LAMP_IGNITION_THRESHOLD_VOLTAGE_V) {
            isLampLit = false;
            relativeIllumination = 0.0;
            reasonVi = `Điện áp (${voltageAtLampV.toFixed(1)} V) dưới ngưỡng kích phát xạ của tim đèn vonfram (2.5 V)`;
          } else {
            isLampLit = true;
            relativeIllumination = Math.min(1.0, Math.max(0.08, voltageAtLampV / 12.0));
            reasonVi = `Đèn sáng rực rỡ ở điện áp ${voltageAtLampV.toFixed(1)} V, dòng điện ${currentAmperes.toFixed(2)} A`;
          }
        }
      }
    }

    // Tính toán số chỉ đồng hồ vạn năng DMM
    let dmmReading = '0.00';
    let uncertaintyUnit = 'V';
    const dmmMode = state.multimeterMode || 'DCV';
    if (dmmMode === 'DCV' || dmmMode === 'V') {
      uncertaintyUnit = 'V';
      if (!isCircuitClosed || !psuPoweredOn) {
        dmmReading = '0.00 V';
      } else {
        dmmReading = `${MetrologyEngine.formatReading(voltageAtLampV, 0.01)} V`;
      }
    } else if (dmmMode === 'DCA' || dmmMode === 'A') {
      uncertaintyUnit = 'A';
      if (!isCircuitClosed || !psuPoweredOn || !lampSwitchOn) {
        dmmReading = '0.00 A';
      } else {
        dmmReading = `${MetrologyEngine.formatReading(currentAmperes, 0.01)} A`;
      }
    } else if (dmmMode === 'OHM' || dmmMode === 'Ω') {
      uncertaintyUnit = 'Ω';
      if (isCircuitClosed && psuPoweredOn && voltageSettingV > 0.1) {
        // Quy tắc an toàn đo lường: Tuyệt đối không đo điện trở khi mạch đang có điện!
        dmmReading = 'ERR.LIVE';
        warnings.push('LIVE_OHM_MEASUREMENT_PROHIBITED');
      } else if (!isCircuitClosed) {
        dmmReading = 'O.L'; // Open Loop / Vô cùng lớn
      } else {
        const staticOhms = Number(state.lampResistanceOhms ?? 12.0);
        dmmReading = `${staticOhms.toFixed(1)} Ω`;
      }
    }

    const uncertainty = MetrologyEngine.calculateUncertaintyBudget({
      leastCount: uncertaintyUnit === 'Ω' ? 0.1 : 0.01,
      instrumentalError: uncertaintyUnit === 'Ω' ? 0.2 : 0.02,
      repeatabilitySigma: 0.005,
      unit: uncertaintyUnit,
    });

    return {
      derived: {
        isCircuitClosed,
        isCablesConnected,
        cableDistanceM,
        isWithinMaxReach,
        psuPoweredOn,
        lampSwitchOn,
        voltageSettingV,
        voltageAtLampV,
        internalResistanceOhms: Number(state.internalResistanceOhms ?? 0.0),
        voltageSagVolts: voltageSettingV - voltageAtLampV,
        currentAmperes,
        lampPowerWatts,
        isLampLit,
        relativeIllumination,
        dmmReading,
        reasonVi,
      },
      valid: errors.length === 0,
      warnings,
      errors,
      uncertainty,
      provenance: {
        solverId: CircuitSolver.SOLVER_ID,
        version: CircuitSolver.VERSION,
        lawsApplied: [
          'Định luật Ohm cho toàn mạch',
          'Định luật Kirchhoff',
          'Ngưỡng kích phát xạ nhiệt vonfram',
          'Giới hạn tầm với cáp điện thực tế',
        ],
        referenceFormulasLatex: [
          'I = \\frac{U}{R + r}',
          'P = U \\cdot I',
          'U \\ge U_{ignition} \\implies \\text{Lit}',
        ],
        computationTimestamp: Date.now(),
      },
    };
  }

}
