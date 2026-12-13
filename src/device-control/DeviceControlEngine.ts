import {
  DeviceControlProfile,
  DevicePartSpec,
  DevicePartHelpMeta,
} from './DeviceControlProfile';
import {
  DEVICE_CONTROL_PROFILES,
  getDeviceControlProfile,
} from './DeviceControlProfilesData';
import { scientificSolverRegistry } from '../scientific-solvers/ScientificSolverRegistry';
import { SolverResult } from '../scientific-solvers/types';

export class DeviceControlEngine {
  private static instance: DeviceControlEngine;

  private profiles: Map<string, DeviceControlProfile> = new Map();

  private constructor() {
    // Nạp sẵn toàn bộ profiles đã định nghĩa
    Object.values(DEVICE_CONTROL_PROFILES).forEach((profile) => {
      this.profiles.set(profile.deviceId, profile);
      this.profiles.set(profile.archetype, profile);
    });
  }

  public static getInstance(): DeviceControlEngine {
    if (!DeviceControlEngine.instance) {
      DeviceControlEngine.instance = new DeviceControlEngine();
    }
    return DeviceControlEngine.instance;
  }

  public getProfile(deviceIdOrArchetype: string): DeviceControlProfile | null {
    return this.profiles.get(deviceIdOrArchetype) ?? getDeviceControlProfile(deviceIdOrArchetype);
  }

  public listProfiles(): DeviceControlProfile[] {
    const unique = new Map<string, DeviceControlProfile>();
    this.profiles.forEach((p) => unique.set(p.deviceId, p));
    return Array.from(unique.values());
  }

  public getPartSpec(deviceId: string, partId: string): DevicePartSpec | null {
    const profile = this.getProfile(deviceId);
    if (!profile) return null;
    return profile.parts.find((p) => p.partId === partId || p.nodeName === partId) ?? null;
  }

  public getPartHelp(deviceId: string, partId: string): DevicePartHelpMeta | null {
    const part = this.getPartSpec(deviceId, partId);
    return part ? part.help : null;
  }

  /**
   * Vòng 66 (C2, QĐ-29): dựng state cho solver từ topology — MỘT đường
   * duy nhất nạp trạng thái dây thật (reconcile ghi circuit* vào
   * instanceState, inspector truyền qua topology). Chỉ bổ sung trường
   * còn thiếu trong state, không ghi đè số liệu state đã có. Profile vẫn
   * đọc state gốc (không qua bản sao này).
   */
  private buildSolverState(
    state: Record<string, any>,
    topology?: any,
  ): Record<string, any> {
    if (!topology) return state;
    const solverState = { ...state };
    if (solverState.isCablesConnected === undefined && topology.isCablesConnected !== undefined) {
      solverState.isCablesConnected = topology.isCablesConnected;
    }
    if (solverState.wirePosConnected === undefined && topology.wirePosConnected !== undefined) {
      solverState.wirePosConnected = topology.wirePosConnected;
    }
    if (solverState.wireNegConnected === undefined && topology.wireNegConnected !== undefined) {
      solverState.wireNegConnected = topology.wireNegConnected;
    }
    if (topology.circuitPsuOn !== undefined) {
      solverState.psuPoweredOn = topology.circuitPsuOn;
    }
    if (solverState.lampSwitchOn === undefined && topology.lampSwitchOn !== undefined) {
      solverState.lampSwitchOn = topology.lampSwitchOn;
    }
    return solverState;
  }

  /**
   * Tính toán kết quả đầu ra khoa học theo chu trình nhân quả chuẩn:
   * USER_ACTION -> CONTROL_STATE -> SCIENTIFIC_MODEL -> OUTPUTS
   */
  public evaluateOutputs(
    deviceIdOrArchetype: string,
    state: Record<string, any>,
    env?: Record<string, number>,
    topology?: any,
  ): Record<string, any> {
    const profile = this.getProfile(deviceIdOrArchetype);
    const baseOutputs = profile && profile.evaluateOutputs ? profile.evaluateOutputs(state) : {};

    // Kết hợp tính toán chuyên sâu từ Scientific Solver Registry
    // V66: truyền archetype để solver phân biệt miền (vd OpticsSolver
    // đọc laserBeamsOn cho laser thay vì fallback isPoweredOn).
    const key = profile ? profile.archetype : deviceIdOrArchetype;
    const solverRes = scientificSolverRegistry.solve(key, {
      instanceId: profile ? profile.deviceId : 'inst-0',
      archetype: key,
      state: this.buildSolverState(state, topology),
      environment: env,
      topology,
    });

    // P0-3 (audit 12/12/2026): solver derived KHÔNG được ghi đè khóa
    // output mà profile đã khai báo VÀ đã tính từ state thật. Trước đây
    // {...base, ...derived} khiến nhiệt kế state 100 °C hiện 25 °C
    // (FluidThermalSolver không đọc state.temperatureC, trả nhiệt độ
    // phòng), thấu kính d'=16,7 cm bị ghi đè 20 cm, bình tràn bị ghi
    // đè 0. Solver vẫn bổ sung: (a) khóa khai báo mà profile không trả
    // (vd cốc temperatureC = "Nhiệt độ dừng dự báo" Vòng 74), (b) mọi
    // khóa derived ngoài danh sách output khai báo.
    const merged: Record<string, any> = {
      ...baseOutputs,
      ...solverRes.derived,
    };
    if (profile) {
      for (const out of profile.outputs) {
        if (baseOutputs[out.key] !== undefined) {
          merged[out.key] = baseOutputs[out.key];
        }
      }
    }

    return {
      ...merged,
      _uncertainty: solverRes.uncertainty,
      _provenance: solverRes.provenance,
    };
  }

  /**
   * Đánh giá trực tiếp kết quả khoa học và ngân sách sai số đo lường
   */
  public evaluateScientificResult(
    deviceIdOrArchetype: string,
    state: Record<string, any>,
    env?: Record<string, number>,
    topology?: any,
  ): SolverResult<any> {
    const profile = this.getProfile(deviceIdOrArchetype);
    const key = profile ? profile.archetype : deviceIdOrArchetype;
    return scientificSolverRegistry.solve(key, {
      instanceId: profile ? profile.deviceId : 'unknown',
      archetype: key,
      state: this.buildSolverState(state, topology),
      environment: env,
      topology,
    });
  }
}

export const deviceControlEngine = DeviceControlEngine.getInstance();
