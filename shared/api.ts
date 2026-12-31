export const LIMITS = {
  passwordMin: 8,
  passwordMax: 200,
  emailMax: 254,
  questionMax: 500,
  hintMax: 500,
  questionsMax: 50,
  promptNameMax: 100,
  promptMax: 20000,
  modelMax: 200,
  answerMax: 5000,
  answersTotalMax: 40000,
  recordingMaxSeconds: 300,
  markdownMax: 120000,
  commentMax: 1000,
  commentsMax: 200,
  quoteMax: 1000,
} as const;

export interface RegenerateRequest {
  markdown: string;
  /** Index into the book's sections, or null to rewrite the whole book. */
  section: number | null;
  agendaComments: { title: string; text: string }[];
  passageComments: { quote: string; text: string }[];
}

export interface SessionUser {
  id: string;
  name: string;
  role: 'user' | 'admin';
}

export interface Question {
  id: number;
  text: string;
  hint: string;
  required: boolean;
}

export type QuestionInput = Omit<Question, 'id'>;

export interface SystemPrompt {
  id: number;
  name: string;
  content: string;
  active: boolean;
}

export type SystemPromptInput = Pick<SystemPrompt, 'name' | 'content'>;

export type ProviderId = 'gemini' | 'openai' | 'anthropic' | 'compatible';

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  configured: boolean;
  defaultModel: string;
  /** Environment variables that configure this provider. */
  envVars: string[];
}

export interface LlmSettings {
  provider: ProviderId;
  model: string;
}

export interface AdminConfig {
  questions: Question[];
  prompts: SystemPrompt[];
  llm: LlmSettings;
  providers: ProviderInfo[];
}

export interface InterviewConfig {
  questions: Question[];
  sttAvailable: boolean;
  generationAvailable: boolean;
}

export interface AnswerInput {
  questionId: number;
  answer: string;
}

export type SttServerMessage =
  | { type: 'ready' }
  | { type: 'partial'; text: string }
  | { type: 'final'; text: string }
  | { type: 'error'; message: string };
