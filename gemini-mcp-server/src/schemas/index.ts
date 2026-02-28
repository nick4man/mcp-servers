import { z } from "zod";
import { ResponseFormat, EmbeddingTaskType, DEFAULT_MODEL, DEFAULT_EMBEDDING_MODEL } from "../constants.js";

// Part schema
const PartSchema = z.object({
  text: z.string().optional(),
  inlineData: z.object({
    mimeType: z.string(),
    data: z.string()
  }).optional()
}).refine(
  data => data.text !== undefined || data.inlineData !== undefined,
  { message: "Either text or inlineData must be provided" }
);

// Content schema
const ContentSchema = z.object({
  role: z.enum(["user", "model"]).optional(),
  parts: z.array(PartSchema).min(1)
});

// Generation config schema
const GenerationConfigSchema = z.object({
  temperature: z.number().min(0).max(2).optional()
    .describe("Controls randomness. Higher = more creative (0.0-2.0)"),
  topP: z.number().min(0).max(1).optional()
    .describe("Nucleus sampling threshold (0.0-1.0)"),
  topK: z.number().int().min(1).optional()
    .describe("Top-K sampling parameter"),
  maxOutputTokens: z.number().int().min(1).optional()
    .describe("Maximum tokens in response"),
  candidateCount: z.number().int().min(1).max(8).default(1)
    .describe("Number of response candidates (1-8)"),
  stopSequences: z.array(z.string()).optional()
    .describe("Sequences that stop generation")
}).strict().optional();

// Generate content input schema
export const GenerateContentInputSchema = z.object({
  model: z.string().default(DEFAULT_MODEL)
    .describe(`Gemini model to use (default: ${DEFAULT_MODEL})`),
  prompt: z.string().min(1).max(100000)
    .describe("Text prompt to send to the model"),
  systemInstruction: z.string().optional()
    .describe("System instruction to guide model behavior"),
  generationConfig: GenerationConfigSchema
    .describe("Configuration for text generation"),
  response_format: z.nativeEnum(ResponseFormat).default(ResponseFormat.MARKDOWN)
    .describe("Output format: 'markdown' for human-readable or 'json' for machine-readable")
}).strict();

export type GenerateContentInput = z.infer<typeof GenerateContentInputSchema>;

// Chat input schema (multi-turn conversation)
export const ChatInputSchema = z.object({
  model: z.string().default(DEFAULT_MODEL)
    .describe(`Gemini model to use (default: ${DEFAULT_MODEL})`),
  messages: z.array(z.object({
    role: z.enum(["user", "model"]),
    content: z.string().min(1)
  })).min(1)
    .describe("Conversation history with alternating user/model messages"),
  systemInstruction: z.string().optional()
    .describe("System instruction to guide model behavior"),
  generationConfig: GenerationConfigSchema
    .describe("Configuration for text generation"),
  response_format: z.nativeEnum(ResponseFormat).default(ResponseFormat.MARKDOWN)
    .describe("Output format: 'markdown' or 'json'")
}).strict();

export type ChatInput = z.infer<typeof ChatInputSchema>;

// Embed content input schema
export const EmbedContentInputSchema = z.object({
  model: z.string().default(DEFAULT_EMBEDDING_MODEL)
    .describe(`Embedding model (default: ${DEFAULT_EMBEDDING_MODEL})`),
  text: z.string().min(1).max(50000)
    .describe("Text to generate embedding for"),
  taskType: z.nativeEnum(EmbeddingTaskType).optional()
    .describe("Task type hint for embedding optimization"),
  outputDimensionality: z.number().int().min(1).optional()
    .describe("Desired embedding dimensions (model-dependent)"),
  response_format: z.nativeEnum(ResponseFormat).default(ResponseFormat.JSON)
    .describe("Output format: 'json' (recommended) or 'markdown'")
}).strict();

export type EmbedContentInput = z.infer<typeof EmbedContentInputSchema>;

// Batch embed input schema
export const BatchEmbedInputSchema = z.object({
  model: z.string().default(DEFAULT_EMBEDDING_MODEL)
    .describe(`Embedding model (default: ${DEFAULT_EMBEDDING_MODEL})`),
  texts: z.array(z.string().min(1)).min(1).max(100)
    .describe("Array of texts to embed (max 100)"),
  taskType: z.nativeEnum(EmbeddingTaskType).optional()
    .describe("Task type hint for embedding optimization"),
  response_format: z.nativeEnum(ResponseFormat).default(ResponseFormat.JSON)
    .describe("Output format: 'json' (recommended) or 'markdown'")
}).strict();

export type BatchEmbedInput = z.infer<typeof BatchEmbedInputSchema>;

// List models input schema
export const ListModelsInputSchema = z.object({
  pageSize: z.number().int().min(1).max(1000).default(50)
    .describe("Number of models to return per page (1-1000)"),
  pageToken: z.string().optional()
    .describe("Token for pagination"),
  response_format: z.nativeEnum(ResponseFormat).default(ResponseFormat.MARKDOWN)
    .describe("Output format: 'markdown' or 'json'")
}).strict();

export type ListModelsInput = z.infer<typeof ListModelsInputSchema>;

// Get model input schema
export const GetModelInputSchema = z.object({
  model: z.string().min(1)
    .describe("Model name (e.g., 'gemini-2.5-flash')"),
  response_format: z.nativeEnum(ResponseFormat).default(ResponseFormat.MARKDOWN)
    .describe("Output format: 'markdown' or 'json'")
}).strict();

export type GetModelInput = z.infer<typeof GetModelInputSchema>;

// Count tokens input schema
export const CountTokensInputSchema = z.object({
  model: z.string().default(DEFAULT_MODEL)
    .describe(`Model to use for tokenization (default: ${DEFAULT_MODEL})`),
  text: z.string().min(1)
    .describe("Text to count tokens for"),
  response_format: z.nativeEnum(ResponseFormat).default(ResponseFormat.JSON)
    .describe("Output format: 'json' or 'markdown'")
}).strict();

export type CountTokensInput = z.infer<typeof CountTokensInputSchema>;
