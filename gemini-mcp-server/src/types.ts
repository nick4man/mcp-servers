// Gemini API Type Definitions

export interface Part {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

export interface Content {
  role?: "user" | "model";
  parts: Part[];
}

export interface GenerationConfig {
  temperature?: number;
  topP?: number;
  topK?: number;
  maxOutputTokens?: number;
  candidateCount?: number;
  stopSequences?: string[];
}

export interface SafetySetting {
  category: string;
  threshold: string;
}

export interface GenerateContentRequest {
  contents: Content[];
  generationConfig?: GenerationConfig;
  safetySettings?: SafetySetting[];
}

export interface Candidate {
  content: Content;
  finishReason: string;
  index: number;
  safetyRatings?: Array<{
    category: string;
    probability: string;
  }>;
}

export interface UsageMetadata {
  promptTokenCount: number;
  candidatesTokenCount: number;
  totalTokenCount: number;
}

export interface GenerateContentResponse {
  candidates: Candidate[];
  usageMetadata?: UsageMetadata;
  modelVersion?: string;
}

export interface EmbedContentRequest {
  model: string;
  content: Content;
  taskType?: string;
  title?: string;
  outputDimensionality?: number;
}

export interface EmbedContentResponse {
  embedding: {
    values: number[];
  };
}

export interface BatchEmbedContentsRequest {
  requests: EmbedContentRequest[];
}

export interface BatchEmbedContentsResponse {
  embeddings: Array<{
    values: number[];
  }>;
}

export interface Model {
  [key: string]: unknown;
  name: string;
  version: string;
  displayName: string;
  description: string;
  inputTokenLimit: number;
  outputTokenLimit: number;
  supportedGenerationMethods: string[];
  temperature?: number;
  topP?: number;
  topK?: number;
}

export interface ListModelsResponse {
  [key: string]: unknown;
  models: Model[];
  nextPageToken?: string;
}

export interface CountTokensRequest {
  contents: Content[];
}

export interface CountTokensResponse {
  totalTokens: number;
}

export interface GeminiError {
  error: {
    code: number;
    message: string;
    status: string;
  };
}
