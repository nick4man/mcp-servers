// Gemini API Constants
export const GEMINI_API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

// Default models
export const DEFAULT_MODEL = "gemini-2.5-pro";
export const DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001";

// Rate limiting
export const DEFAULT_MAX_TOKENS = 8192;
export const CHARACTER_LIMIT = 100000;

// Response formats
export enum ResponseFormat {
  JSON = "json",
  MARKDOWN = "markdown"
}

// Task types for embeddings
export enum EmbeddingTaskType {
  RETRIEVAL_QUERY = "RETRIEVAL_QUERY",
  RETRIEVAL_DOCUMENT = "RETRIEVAL_DOCUMENT",
  SEMANTIC_SIMILARITY = "SEMANTIC_SIMILARITY",
  CLASSIFICATION = "CLASSIFICATION",
  CLUSTERING = "CLUSTERING"
}
