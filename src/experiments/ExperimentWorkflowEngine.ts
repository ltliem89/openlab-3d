/**
 * OPENLAB 3D — EXPERIMENT WORKFLOW ENGINE & AR NEURAL STEP RUNTIME
 * Integrates with NeuralConnectionEngine, FSM Workflow Execution, and Pedagogical Guidance.
 */

import { SceneInstance } from '../domain/types';
import { EXPERIMENT_WORKFLOWS, ExperimentWorkflowDefinition, WorkflowStepSpec } from './ExperimentWorkflows';
import { neuralConnectionEngine } from '../domain/neuralConnectionEngine';
import { MOCK_EQUIPMENT_ASSETS } from '../data/catalogAssets';
// Vòng 62 (§2.2 điểm gắn 3, D-7): mỗi lần bắt đầu 1 workflow là 1 phiên đo
// mới — reset bộ đếm chuột can thiệp về 0.
import { startMouseInterventionSession } from './mouseIntervention';
// Vòng 62 (D-1): mirror id workflow đang chạy cho chunk chính (xem activeWorkflowStore.ts).
import { setActiveWorkflowId } from './activeWorkflowStore';

// C-18/C-19 (Vòng 4): tra archetype thật trong catalog theo assetId.
// Vòng (b): map xây lúc nạp module engine (engine ở chunk lazy LabViewport3D,
// import tĩnh catalogAssets trực tiếp — dataset chỉ 1 bản trong chunk
// catalogAssets, không qua barrel ./experiments).
const ARCHETYPE_BY_ASSET_ID = new Map(
  MOCK_EQUIPMENT_ASSETS.map((a) => [a.assetId, a.geometry.proceduralArchetype]),
);

/**
 * Một yêu cầu trong requiredArchetypes khớp với một instance khi:
 * - archetype thật trong catalog của instance bằng đúng chuỗi yêu cầu, HOẶC
 * - assetId chứa chuỗi yêu cầu (tương thích ngược với các requiredArchetypes cũ
 *   đang là mảnh assetId như 'BAL', 'BKR').
 * Trước Vòng 4 chỉ có nhánh thứ hai (substring trên assetId) nên các chuỗi
 * archetype thật như 'spring-dynamometer' không bao giờ khớp.
 */
export function matchesRequiredArchetype(instance: SceneInstance, req: string): boolean {
  const arch = ARCHETYPE_BY_ASSET_ID.get(instance.assetId);
  if (arch === req) return true;
  return instance.assetId.toLowerCase().includes(req.toLowerCase());
}

export interface WorkflowProgressState {
  workflowId: string | null;
  stepIndex: number;
  totalSteps: number;
  isCompleted: boolean;
  scorePercent: number;
  elapsedSeconds: number;
  currentStep: WorkflowStepSpec | null;
}

export interface ARNeuralRecommendation {
  hasRecommendation: boolean;
  stepIndex: number;
  titleVi: string;
  // Vòng 9 (2a'): tiêu đề bước song ngữ — UI chọn theo lang, fallback titleVi.
  titleEn: string;
  instructionVi: string;
  actionVerbVi: string;
  scientificConceptVi: string;
  mathFormulaLatex: string;
  sourceAssetId?: string;
  targetAssetId?: string;
  hintVi?: string;
  // Vòng 10 (3): khóa dịch song song cho dữ liệu hướng dẫn (mẫu reasonKey
  // Vòng 7). instruction/action/hint lấy từ step spec + guard return;
  // passedHint: key tĩnh của 'Thao tác chuẩn xác!' khi guard pass;
  // rhoHint: key + params của câu gợi ý sai số ρ (chỉ WF-01 s4).
  instructionKey?: string;
  instructionParams?: Record<string, number | string | undefined>;
  actionKey?: string;
  actionParams?: Record<string, number | string | undefined>;
  hintKey?: string;
  hintParams?: Record<string, number | string | undefined>;
  rhoHintKey?: string;
  rhoHintParams?: Record<string, number | string | undefined>;
}

export class ExperimentWorkflowEngine {
  private static instance: ExperimentWorkflowEngine;

  private _activeWorkflowId: string | null = null;
  private _currentStepIndex: number = 1;
  private _completedStepIndices: Set<number> = new Set();
  private _workflowStartTime: number = 0;
  private _isCompleted: boolean = false;
  private _stepDwellTimeSeconds: number = 0;

  private constructor() {}

  public static getInstance(): ExperimentWorkflowEngine {
    if (!ExperimentWorkflowEngine.instance) {
      ExperimentWorkflowEngine.instance = new ExperimentWorkflowEngine();
    }
    return ExperimentWorkflowEngine.instance;
  }

  public listWorkflows(): ExperimentWorkflowDefinition[] {
    return Object.values(EXPERIMENT_WORKFLOWS);
  }

  public getWorkflow(workflowId: string): ExperimentWorkflowDefinition | null {
    return EXPERIMENT_WORKFLOWS[workflowId] ?? null;
  }

  public validateStep(
    workflowId: string,
    stepIndex: number,
    instances: SceneInstance[],
    topology?: any
  ): { isPassed: boolean; reasonVi: string; hintVi?: string } {
    const wf = this.getWorkflow(workflowId);
    if (!wf) return { isPassed: false, reasonVi: 'Không tìm thấy quy trình thí nghiệm' };
    const step = wf.steps.find((s) => s.stepIndex === stepIndex);
    if (!step) return { isPassed: false, reasonVi: 'Không tìm thấy bước thí nghiệm' };
    return step.validationGuard(instances, topology);
  }

  public startWorkflow(workflowId: string): boolean {
    const wf = this.getWorkflow(workflowId);
    if (!wf) return false;

    this._activeWorkflowId = workflowId;
    this._currentStepIndex = 1;
    this._completedStepIndices.clear();
    this._workflowStartTime = Date.now();
    this._isCompleted = false;
    this._stepDwellTimeSeconds = 0;
    // Vòng 62 (D-7): bắt đầu bài mới = phiên đo chuột mới (reset về 0).
    startMouseInterventionSession(workflowId);
    // Vòng 62 (D-1): mirror id cho chunk chính (App đọc, không import engine).
    setActiveWorkflowId(workflowId);

    // Vòng 70 (D2): viewport nghe sự kiện này để ghi WORKFLOW_STARTED
    // (ranh giới lần thử cho gradeAccumulator) — dispatch đồng bộ tại
    // đây nên STARTED vào nhật ký trước FAIL đầu tiên của lần thử mới.
    this._dispatchEngineEvent('openlab:workflow-started', {
      workflowId,
      firstStep: wf.steps[0] ?? null,
    });

    return true;
  }

  public stopWorkflow(): void {
    const prevWfId = this._activeWorkflowId;
    this._activeWorkflowId = null;
    this._currentStepIndex = 1;
    this._completedStepIndices.clear();
    this._isCompleted = false;
    // Vòng 62 (D-1): mirror id cho chunk chính (App đọc, không import engine).
    setActiveWorkflowId(null);

    if (prevWfId) {
      this._dispatchEngineEvent('openlab:workflow-stopped', { workflowId: prevWfId });
    }
  }

  public getActiveWorkflow(): ExperimentWorkflowDefinition | null {
    if (!this._activeWorkflowId) return null;
    return this.getWorkflow(this._activeWorkflowId);
  }

  public getCurrentStep(): WorkflowStepSpec | null {
    const wf = this.getActiveWorkflow();
    if (!wf) return null;
    return wf.steps.find((s) => s.stepIndex === this._currentStepIndex) ?? null;
  }

  public getProgressState(): WorkflowProgressState {
    const wf = this.getActiveWorkflow();
    if (!wf) {
      return {
        workflowId: null,
        stepIndex: 0,
        totalSteps: 0,
        isCompleted: false,
        scorePercent: 0,
        elapsedSeconds: 0,
        currentStep: null,
      };
    }

    const totalSteps = wf.steps.length;
    const completedCount = this._completedStepIndices.size;
    const scorePercent = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;
    const elapsedSeconds = this._workflowStartTime > 0 ? (Date.now() - this._workflowStartTime) / 1000 : 0;

    return {
      workflowId: wf.workflowId,
      stepIndex: this._currentStepIndex,
      totalSteps,
      isCompleted: this._isCompleted,
      scorePercent,
      elapsedSeconds,
      currentStep: this.getCurrentStep(),
    };
  }

  /**
   * Đánh giá bước thí nghiệm hiện tại theo thời gian thực (Precondition Guard Validation)
   */
  public evaluateCurrentStep(
    instances: SceneInstance[],
    topology?: any
  ): {
    isPassed: boolean;
    reasonVi: string;
    hintVi?: string;
    reasonKey?: string;
    reasonParams?: Record<string, number | string | undefined>;
    hintKey?: string;
    hintParams?: Record<string, number | string | undefined>;
  } {
    const step = this.getCurrentStep();
    if (!step) {
      return { isPassed: false, reasonVi: 'Không có bài thí nghiệm nào đang diễn ra' };
    }
    return step.validationGuard(instances, topology);
  }

  /**
   * Tiến bước thí nghiệm (FSM Transition) nếu điều kiện thỏa mãn
   */
  public advanceStep(
    instances: SceneInstance[],
    topology?: any
  ): { success: boolean; reasonVi: string; isWorkflowFinished: boolean } {
    const wf = this.getActiveWorkflow();
    const step = this.getCurrentStep();
    if (!wf || !step) {
      return { success: false, reasonVi: 'Không có bài thí nghiệm', isWorkflowFinished: false };
    }

    const evalResult = step.validationGuard(instances, topology);
    if (!evalResult.isPassed) {
      return {
        success: false,
        reasonVi: evalResult.reasonVi,
        isWorkflowFinished: false,
      };
    }

    this._completedStepIndices.add(step.stepIndex);
    this._stepDwellTimeSeconds = 0;

    const nextStep = wf.steps.find((s) => s.stepIndex === step.stepIndex + 1);
    if (nextStep) {
      this._currentStepIndex = nextStep.stepIndex;
      this._dispatchEngineEvent('openlab:workflow-step-advanced', {
        workflowId: wf.workflowId,
        previousStepIndex: step.stepIndex,
        currentStepIndex: this._currentStepIndex,
        step: nextStep,
      });
      return {
        success: true,
        reasonVi: `Hoàn thành ${step.titleVi}. Chuyển sang ${nextStep.titleVi}`,
        isWorkflowFinished: false,
      };
    } else {
      this._isCompleted = true;
      this._dispatchEngineEvent('openlab:workflow-completed', {
        workflowId: wf.workflowId,
        totalSteps: wf.steps.length,
        elapsedSeconds: (Date.now() - this._workflowStartTime) / 1000,
      });
      return {
        success: true,
        reasonVi: `Chúc mừng bạn đã xuất sắc hoàn thành toàn bộ thí nghiệm: "${wf.titleVi}"!`,
        isWorkflowFinished: true,
      };
    }
  }

  /**
   * Cung cấp chỉ dẫn nơ-ron AR thời gian thực cho người học
   */
  public getARNeuralRecommendation(instances: SceneInstance[], topology?: any): ARNeuralRecommendation {
    const step = this.getCurrentStep();
    if (!step) {
      return {
        hasRecommendation: false,
        stepIndex: 0,
        titleVi: '',
        titleEn: '',
        instructionVi: '',
        actionVerbVi: '',
        scientificConceptVi: '',
        mathFormulaLatex: '',
      };
    }

    const evalResult = step.validationGuard(instances, topology);
    const requiredArchetypes = step.requiredArchetypes;
    let sourceAssetId: string | undefined = undefined;
    let targetAssetId: string | undefined = undefined;

    if (requiredArchetypes.length > 0) {
      const matchInstA = instances.find((i) =>
        requiredArchetypes.some((req) => matchesRequiredArchetype(i, req))
      );
      if (matchInstA) sourceAssetId = matchInstA.assetId;
    }

    if (requiredArchetypes.length > 1) {
      const matchInstB = instances.find(
        (i) =>
          i.assetId !== sourceAssetId &&
          requiredArchetypes.some((req) => matchesRequiredArchetype(i, req))
      );
      if (matchInstB) targetAssetId = matchInstB.assetId;
    }

    // Vòng 7 (B) — câu gợi ý sai số ρ, CHỈ cho bước tính ρ của WF-01
    // (WF01-STEP-04, khái niệm m = D·V — WF-01 không có guard tính ρ riêng
    // nên đây là bước duy nhất của WF-01 gắn với ρ). hintVi được sinh tại
    // đây (hint của guard, hoặc reasonVi khi không có hint); các bước và
    // workflow khác không đổi. Câu này chỉ hiện khi guard fail (học sinh
    // kẹt); khi pass, hint vẫn là 'Thao tác chuẩn xác!'.
    const isRhoStep =
      this.getActiveWorkflow()?.workflowId === 'WF-01' &&
      step.stepId === 'WF01-STEP-04';
    const rhoHintSuffix = isRhoStep
      ? ' Ống đong đang quyết định sai số của em: ±1 ml trên 24,5 ml (≈5,8%) áp đảo cân ±0,03 g trên 66,25 g (≈0,05%) — muốn ρ chính xác hơn, hãy đọc mực nước thật ngang tầm mắt, mắt ngang đáy mặt cong.'
      : '';
    // Vòng 10 (3) + Vòng 11 (d): rhoHintKey + params song song với
    // rhoHintSuffix — giá trị số truyền qua params DẠNG SỐ THÔ, không
    // hard-code số trong bản dịch (Vòng 7 C); translate() format theo
    // locale (vi: 24,5 / en: 24.5). Dấu ± nằm trong TEMPLATE, không nằm
    // trong params.
    const rhoHintParams = isRhoStep
      ? { vU: 1, v: 24.5, vRel: 5.8, mU: 0.03, m: 66.25, mRel: 0.05 }
      : undefined;

    return {
      hasRecommendation: true,
      stepIndex: step.stepIndex,
      titleVi: step.titleVi,
      titleEn: step.titleEn,
      instructionVi: step.instructionVi,
      actionVerbVi: step.suggestedActionVi,
      scientificConceptVi: step.scientificConceptVi,
      mathFormulaLatex: step.mathFormulaLatex,
      sourceAssetId,
      targetAssetId,
      hintVi: !evalResult.isPassed
        ? (evalResult.hintVi || evalResult.reasonVi) + rhoHintSuffix
        : 'Thao tác chuẩn xác!',
      // Vòng 10 (3): copy key từ step/guard; hintVi giữ nguyên làm fallback.
      instructionKey: step.instructionKey,
      instructionParams: step.instructionParams,
      actionKey: step.actionKey,
      actionParams: step.actionParams,
      hintKey: evalResult.hintKey ?? (evalResult.isPassed ? 'guide.passedHint' : undefined),
      hintParams: evalResult.hintParams,
      rhoHintKey: isRhoStep ? 'guide.wf01.rhoHint' : undefined,
      rhoHintParams,
    };
  }

  /**
   * Tích hợp kiểm thử bước thí nghiệm liên tục theo bước thời gian dt
   */
  public solveContinuousStepVerification(
    instances: SceneInstance[],
    dtSeconds: number,
    topology?: any
  ): { stepAdvanced: boolean; progressPercent: number } {
    if (!this._activeWorkflowId || this._isCompleted) {
      return { stepAdvanced: false, progressPercent: 100 };
    }

    this._stepDwellTimeSeconds += dtSeconds;
    const wf = this.getActiveWorkflow();
    if (!wf) return { stepAdvanced: false, progressPercent: 0 };

    const evalResult = this.evaluateCurrentStep(instances, topology);
    let stepAdvanced = false;

    // Đợt 3A: bước 1 "Bố trí…" khi thiết bị đã bố trí sẵn và guard đạt
    // thì qua ngay, học sinh vào thẳng bước hành động.
    const stepNow = this.getCurrentStep();
    const isPresetSetupStep = stepNow?.stepIndex === 1 && /bố trí/i.test(stepNow.titleVi);
    // Nếu bước thí nghiệm đạt yêu cầu và giữ ổn định >= 0.8 giây, tự động tiến bước
    if (evalResult.isPassed && (isPresetSetupStep || this._stepDwellTimeSeconds >= 0.8)) {
      const adv = this.advanceStep(instances, topology);
      stepAdvanced = adv.success;
    }

    const totalSteps = wf.steps.length;
    const progressPercent = totalSteps > 0
      ? Math.min(100, Math.round(((this._currentStepIndex - 1) / totalSteps) * 100))
      : 0;

    return { stepAdvanced, progressPercent };
  }

  private _dispatchEngineEvent(eventName: string, detail: any) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(eventName, { detail }));
    }
  }
}

export const experimentWorkflowEngine = ExperimentWorkflowEngine.getInstance();
