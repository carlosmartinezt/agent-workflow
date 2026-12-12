export type StepStatus = "pass" | "fail" | "needs_input";

export interface Envelope<T = Record<string, unknown>> {
  step: string;
  status: StepStatus;
  summary: string;
  data: T;
  evidence: string[];
  nextAction?: string;
  timestamp: string;
}

export interface GateCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface GateResult {
  passed: boolean;
  checks: GateCheck[];
}

export interface WorkflowConfig {
  project: string;
  defaultWorkflow?: string;
  workflowsDir?: string;
  runsDir?: string;
  scope?: {
    allowed?: string[];
    protected?: string[];
  };
  [key: string]: unknown;
}

export interface HumanInput {
  step: string;
  question: string;
  answer: string;
  timestamp: string;
}

export interface StepContext {
  runId: string;
  runDir: string;
  config: WorkflowConfig;
  dryRun: boolean;
  humanInput?: HumanInput;
  readArtifact: <T = unknown>(fileName: string) => T;
  writeArtifact: (fileName: string, data: unknown) => string;
}

export interface StepDef {
  id: string;
  description: string;
  /** Code step handler. If omitted and `prompt` is provided, the step runs as an LLM step. */
  run?: (ctx: StepContext) => Promise<Omit<Envelope, "step" | "timestamp">>;
  /** Markdown prompt path for LLM steps (resolved relative to the workflow folder, or repo root). */
  prompt?: string;
  /** Alias for `prompt`. */
  promptFile?: string;
  /** Optional temporary JSON artifact (in runDir) this step reads. */
  inputFile?: string;
  /** Optional temporary JSON artifact (in runDir) this step writes. */
  outputFile?: string;
  /** Optional top-level JSON keys that must exist in outputFile for the gate to pass. */
  requiredFields?: string[];
  /** Optional declarative gate rules (supported in workflow.yaml and workflow.ts). */
  gates?: Record<string, unknown>[];
  /** Optional custom deterministic gate run after the step finishes. */
  gate?: (ctx: StepContext) => Promise<GateResult>;
}

export interface WorkflowDef {
  name: string;
  description: string;
  schedule?: string;
  timezone?: string;
  steps: StepDef[];
}

export interface RunManifest {
  runId: string;
  workflow: string;
  status: "running" | "waiting_for_llm" | "needs_input" | "done" | "failed";
  dryRun: boolean;
  startedAt: string;
  updatedAt: string;
  currentStepIndex: number;
  completedSteps: string[];
  humanInputs?: HumanInput[];
  envelopes: Record<string, Envelope>;
}

export function defineWorkflow(def: WorkflowDef): WorkflowDef;
export function checkJsonFields(filePath: string, requiredFields?: string[]): GateCheck;
export function checkGitScope(allowed?: string[], protectedPaths?: string[], baseRef?: string): GateCheck;
export function checkCommand(name: string, cmd: string, args: string[], expectedExitCodes?: number[]): GateCheck;
export function combineGates(checks: GateCheck[]): GateResult;
export function evaluateDeclarativeGates(gateSpecs: Record<string, unknown>[], ctx: StepContext, step: StepDef): GateResult;
export function parseYaml(input: string): unknown;
export function loadConfig(configPath?: string): WorkflowConfig;
export function runDoctor(workflows: Record<string, WorkflowDef>, config?: WorkflowConfig): boolean;
export function startRun(wf: WorkflowDef, dryRun: boolean, config?: WorkflowConfig): RunManifest;
export function recordHumanInput(wf: WorkflowDef, runId: string, answer: string, config?: WorkflowConfig): RunManifest;
export function advanceRun(wf: WorkflowDef, runId: string, config?: WorkflowConfig): Promise<RunManifest>;
export function verifyLlmGate(wf: WorkflowDef, stepId: string, runId: string, config?: WorkflowConfig): Promise<RunManifest>;
export function listRuns(config?: WorkflowConfig): RunManifest[];
export function loadWorkflows(dir?: string): Promise<Record<string, WorkflowDef>>;
