import { create } from "zustand";
import type { Persona, Conversation } from "@shared/types";
import type { ModelBackendKind, ModelProtocol } from "@shared/v2-types";

export type AppView =
  | "setup"
  | "onboarding-persona"
  | "onboarding-priorities"
  | "dashboard"
  | "guided-task"
  | "chat"
  | "settings"
  | "v2-framework-select"
  | "v2-model-backend"
  | "task"
  | "capabilities"
  | "channels"
  | "wizard"
  | "use-cases";

export type WizardStep = "framework" | "config" | "model-location" | "model-local" | "model-cloud" | "deploy" | "channel" | "use-case";

const APP_VIEWS: readonly AppView[] = [
  "setup",
  "onboarding-persona",
  "onboarding-priorities",
  "dashboard",
  "guided-task",
  "chat",
  "settings",
  "v2-framework-select",
  "v2-model-backend",
  "task",
  "capabilities",
  "channels",
  "wizard",
  "use-cases",
];

const WIZARD_STEPS: readonly WizardStep[] = [
  "framework",
  "config",
  "model-location",
  "model-local",
  "model-cloud",
  "deploy",
  "channel",
  "use-case",
];

/**
 * Read optional deep-link params from the URL so a specific screen can be
 * opened directly: `?v=<view>` and `?step=<wizardStep>`.
 *
 * This is a support/debug aid (e.g. link a user straight to Settings or a
 * particular wizard step). Unknown/missing values fall back to the defaults.
 */
function readDeepLink(): { view: AppView; wizardStep: WizardStep } {
  const fallback = { view: "wizard" as AppView, wizardStep: "framework" as WizardStep };
  if (typeof window === "undefined" || !window.location) return fallback;
  const params = new URLSearchParams(window.location.search);
  const v = params.get("v");
  const step = params.get("step");
  const view = (APP_VIEWS as readonly string[]).includes(v ?? "") ? (v as AppView) : fallback.view;
  const wizardStep = (WIZARD_STEPS as readonly string[]).includes(step ?? "") ? (step as WizardStep) : fallback.wizardStep;
  return { view, wizardStep };
}

const deepLink = readDeepLink();

interface GuidedTaskContext {
  personaId: string;
  taskId: string;
}

interface ModelBackendDraft {
  kind: ModelBackendKind;
  provider: string | null;
  baseUrl: string | null;
  protocol: ModelProtocol;
  model: string;
  extra?: Record<string, unknown> | null;
}

interface AppState {
  view: AppView;
  selectedPersonaId: string | null;
  selectedPriorities: string[];
  personas: Persona[];
  conversations: Conversation[];
  ollamaStatus: "not_installed" | "downloading_model" | "starting" | "ready" | "error";
  modelDownloadProgress: number;
  remainingGenerations: number | "unlimited";
  guidedTaskContext: GuidedTaskContext | null;
  currentConversationId: string | null;
  isGenerating: boolean;
  streamingText: string;

  // v2 onboarding state
  selectedFrameworkId: string;
  modelBackendDraft: ModelBackendDraft;
  modelBackendId: string | null;

  // v2 task state
  currentDeploymentId: string | null;
  taskStreamText: string;
  taskStatus: string | null;

  // wizard state
  wizardStep: WizardStep;
  frameworkConfig: { persona?: string; port?: number };
  cloudForm: {
    apiKey: string;
    resourceUrl: string;
    deployment: string;
    apiVersion: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
    modelPath?: string;
  };

  setView: (view: AppView) => void;
  selectPersona: (id: string) => void;
  setPriorities: (priorities: string[]) => void;
  setPersonas: (personas: Persona[]) => void;
  setOllamaStatus: (status: AppState["ollamaStatus"]) => void;
  setModelDownloadProgress: (progress: number) => void;
  setRemainingGenerations: (count: number | "unlimited") => void;
  openGuidedTask: (personaId: string, taskId: string) => void;
  setCurrentConversationId: (id: string | null) => void;
  setIsGenerating: (val: boolean) => void;
  appendStreamingText: (token: string) => void;
  clearStreamingText: () => void;
  setConversations: (convs: Conversation[]) => void;

  // v2 onboarding actions
  setFramework: (id: string) => void;
  setModelBackendDraft: (partial: Partial<ModelBackendDraft>) => void;
  setModelBackendId: (id: string | null) => void;

  // v2 task actions
  setCurrentDeploymentId: (id: string | null) => void;
  appendTaskStreamText: (token: string) => void;
  clearTaskStreamText: () => void;
  setTaskStatus: (status: string | null) => void;
  clearTaskStatus: () => void;

  // wizard actions
  setWizardStep: (step: WizardStep) => void;
  patchWizard: (partial: Partial<Pick<AppState, "frameworkConfig" | "cloudForm">>) => void;
  resetWizard: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  // v2 first-run enters the guided wizard (redesign spec): choose framework →
  // config → model → deploy → task. The v1 "setup" persona/Ollama flow is
  // deferred and no longer the entry point. Deep-link (?v=) may override.
  view: deepLink.view,
  selectedPersonaId: null,
  selectedPriorities: [],
  personas: [],
  conversations: [],
  ollamaStatus: "not_installed",
  modelDownloadProgress: 0,
  remainingGenerations: 20,
  guidedTaskContext: null,
  currentConversationId: null,
  isGenerating: false,
  streamingText: "",

  // v2 onboarding initial state — zeptoclaw is the default framework
  // (only one verified to answer prompts headlessly; see framework-registry.ts)
  selectedFrameworkId: "zeptoclaw",
  modelBackendDraft: {
    kind: "ollama",
    provider: null,
    baseUrl: null,
    protocol: "v1/chat/completions",
    model: "",
    extra: null,
  },
  modelBackendId: null,

  // v2 task initial state
  currentDeploymentId: null,
  taskStreamText: "",
  taskStatus: null,

  // wizard initial state (deep-link ?step= may override)
  wizardStep: deepLink.wizardStep,
  frameworkConfig: {},
  cloudForm: {
    apiKey: "",
    resourceUrl: "",
    deployment: "",
    apiVersion: "",
    region: "",
    accessKeyId: "",
    secretAccessKey: "",
    modelPath: "",
  },

  setView: (view) => set({ view }),
  selectPersona: (id) => set({ selectedPersonaId: id }),
  setPriorities: (priorities) => set({ selectedPriorities: priorities }),
  setPersonas: (personas) => set({ personas }),
  setOllamaStatus: (status) => set({ ollamaStatus: status }),
  setModelDownloadProgress: (progress) => set({ modelDownloadProgress: progress }),
  setRemainingGenerations: (count) => set({ remainingGenerations: count }),
  openGuidedTask: (personaId, taskId) =>
    set({ guidedTaskContext: { personaId, taskId }, view: "guided-task" }),
  setCurrentConversationId: (id) => set({ currentConversationId: id }),
  setIsGenerating: (val) => set({ isGenerating: val }),
  appendStreamingText: (token) => set((s) => ({ streamingText: s.streamingText + token })),
  clearStreamingText: () => set({ streamingText: "" }),
  setConversations: (convs) => set({ conversations: convs }),

  // v2 onboarding actions
  setFramework: (id) => set({ selectedFrameworkId: id }),
  setModelBackendDraft: (partial) =>
    set((s) => ({ modelBackendDraft: { ...s.modelBackendDraft, ...partial } })),
  setModelBackendId: (id) => set({ modelBackendId: id }),

  // v2 task actions
  setCurrentDeploymentId: (id) => set({ currentDeploymentId: id }),
  appendTaskStreamText: (token) => set((s) => ({ taskStreamText: s.taskStreamText + token })),
  clearTaskStreamText: () => set({ taskStreamText: "" }),
  setTaskStatus: (status) => set({ taskStatus: status }),
  clearTaskStatus: () => set({ taskStatus: null }),

  // wizard actions
  setWizardStep: (step) => set({ wizardStep: step }),
  patchWizard: (partial) =>
    set((s) => ({
      ...(partial.frameworkConfig && {
        frameworkConfig: { ...s.frameworkConfig, ...partial.frameworkConfig },
      }),
      ...(partial.cloudForm && {
        cloudForm: { ...s.cloudForm, ...partial.cloudForm },
      }),
    })),
  resetWizard: () =>
    set({
      wizardStep: "framework",
      frameworkConfig: {},
      cloudForm: {
        apiKey: "",
        resourceUrl: "",
        deployment: "",
        apiVersion: "",
        region: "",
        accessKeyId: "",
        secretAccessKey: "",
        modelPath: "",
      },
    }),
}));
