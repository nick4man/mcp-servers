import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express from "express";

import { GeminiApiClient } from "./services/gemini-client.js";
import { ResponseFormat, CHARACTER_LIMIT } from "./constants.js";
import {
  GenerateContentInputSchema,
  ChatInputSchema,
  EmbedContentInputSchema,
  BatchEmbedInputSchema,
  ListModelsInputSchema,
  GetModelInputSchema,
  CountTokensInputSchema,
  type GenerateContentInput,
  type ChatInput,
  type EmbedContentInput,
  type BatchEmbedInput,
  type ListModelsInput,
  type GetModelInput,
  type CountTokensInput
} from "./schemas/index.js";
import type { Content, Model, Part } from "./types.js";

// Initialize API client
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Error: GEMINI_API_KEY environment variable is required");
  process.exit(1);
}

const geminiClient = new GeminiApiClient(apiKey);

// Initialize MCP server
const server = new McpServer({
  name: "gemini-mcp-server",
  version: "1.0.0"
});

// ============================================================================
// Helper Functions
// ============================================================================

function formatModelInfo(model: Model, format: ResponseFormat): string {
  if (format === ResponseFormat.JSON) {
    return JSON.stringify(model, null, 2);
  }
  
  return `## ${model.displayName}
- **Name**: ${model.name}
- **Version**: ${model.version}
- **Description**: ${model.description}
- **Input Token Limit**: ${model.inputTokenLimit.toLocaleString()}
- **Output Token Limit**: ${model.outputTokenLimit.toLocaleString()}
- **Supported Methods**: ${model.supportedGenerationMethods.join(", ")}`;
}

function truncateIfNeeded(text: string): string {
  if (text.length > CHARACTER_LIMIT) {
    return text.slice(0, CHARACTER_LIMIT) + "\n\n[Response truncated due to length]";
  }
  return text;
}

// ============================================================================
// Tool: gemini_generate_content
// ============================================================================

server.registerTool(
  "gemini_generate_content",
  {
    title: "Generate Content with Gemini",
    description: `Generate text content using Google Gemini models.

This tool sends a text prompt to Gemini and returns the model's response.
Supports various generation parameters like temperature, top-p, and max tokens.

Args:
  - model (string): Gemini model ID (default: gemini-2.5-flash)
  - prompt (string): Text prompt to send to the model
  - systemInstruction (string, optional): System instruction to guide behavior
  - generationConfig (object, optional): Generation parameters
    - temperature (number): Randomness control (0.0-2.0)
    - topP (number): Nucleus sampling (0.0-1.0)
    - topK (number): Top-K sampling
    - maxOutputTokens (number): Maximum response length
    - candidateCount (number): Number of responses (1-8)
    - stopSequences (string[]): Stop generation sequences
  - response_format ('markdown' | 'json'): Output format

Returns:
  Generated text content from the model.

Examples:
  - "Explain quantum computing" -> Generate explanation
  - "Write a poem about spring" -> Creative writing
  - Use temperature=0.0 for factual responses
  - Use temperature=1.0+ for creative content`,
    inputSchema: GenerateContentInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true
    }
  },
  async (params: GenerateContentInput) => {
    try {
      const contents: Content[] = [{
        role: "user",
        parts: [{ text: params.prompt }]
      }];

      const request = {
        contents,
        ...(params.systemInstruction && {
          systemInstruction: { parts: [{ text: params.systemInstruction }] }
        }),
        ...(params.generationConfig && { generationConfig: params.generationConfig })
      };

      const response = await geminiClient.generateContent(params.model, request);
      
      if (!response.candidates || response.candidates.length === 0) {
        return {
          content: [{ type: "text", text: "No response generated from the model." }]
        };
      }

      const candidate = response.candidates[0];
      const generatedText = candidate.content.parts
        .map((p: Part) => p.text || "")
        .join("");

      if (params.response_format === ResponseFormat.JSON) {
        const output = {
          text: generatedText,
          finishReason: candidate.finishReason,
          model: params.model,
          usage: response.usageMetadata
        };
        return {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
          structuredContent: output
        };
      }

      const text = truncateIfNeeded(generatedText);
      return { content: [{ type: "text", text }] };

    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        isError: true,
        content: [{ type: "text", text: `Error generating content: ${message}` }]
      };
    }
  }
);

// ============================================================================
// Tool: gemini_chat
// ============================================================================

server.registerTool(
  "gemini_chat",
  {
    title: "Chat with Gemini",
    description: `Multi-turn conversation with Gemini models.

This tool supports multi-turn conversations by accepting a message history.
Each message has a role ('user' or 'model') and content.

Args:
  - model (string): Gemini model ID (default: gemini-2.5-flash)
  - messages (array): Conversation history
    - role ('user' | 'model'): Message sender
    - content (string): Message text
  - systemInstruction (string, optional): System instruction
  - generationConfig (object, optional): Generation parameters
  - response_format ('markdown' | 'json'): Output format

Returns:
  Model's response to the conversation.

Examples:
  - Single turn: [{ role: "user", content: "Hello!" }]
  - Multi-turn: Include previous user and model messages`,
    inputSchema: ChatInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true
    }
  },
  async (params: ChatInput) => {
    try {
      const contents: Content[] = params.messages.map(msg => ({
        role: msg.role,
        parts: [{ text: msg.content }]
      }));

      const request = {
        contents,
        ...(params.systemInstruction && {
          systemInstruction: { parts: [{ text: params.systemInstruction }] }
        }),
        ...(params.generationConfig && { generationConfig: params.generationConfig })
      };

      const response = await geminiClient.generateContent(params.model, request);
      
      if (!response.candidates || response.candidates.length === 0) {
        return {
          content: [{ type: "text", text: "No response generated from the model." }]
        };
      }

      const candidate = response.candidates[0];
      const generatedText = candidate.content.parts
        .map((p: Part) => p.text || "")
        .join("");

      if (params.response_format === ResponseFormat.JSON) {
        const output = {
          text: generatedText,
          role: "model",
          finishReason: candidate.finishReason,
          usage: response.usageMetadata
        };
        return {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
          structuredContent: output
        };
      }

      return { content: [{ type: "text", text: truncateIfNeeded(generatedText) }] };

    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        isError: true,
        content: [{ type: "text", text: `Error in chat: ${message}` }]
      };
    }
  }
);

// ============================================================================
// Tool: gemini_embed_content
// ============================================================================

server.registerTool(
  "gemini_embed_content",
  {
    title: "Generate Text Embeddings",
    description: `Generate embedding vectors for text using Gemini embedding models.

This tool converts text into numerical vectors for semantic search,
clustering, classification, and similarity comparison.

Args:
  - model (string): Embedding model (default: gemini-embedding-001)
  - text (string): Text to embed
  - taskType (string, optional): Optimization hint
    - RETRIEVAL_QUERY: For search queries
    - RETRIEVAL_DOCUMENT: For documents to be searched
    - SEMANTIC_SIMILARITY: For similarity comparison
    - CLASSIFICATION: For classification tasks
    - CLUSTERING: For clustering tasks
  - outputDimensionality (number, optional): Vector dimensions
  - response_format ('json' | 'markdown'): Output format

Returns:
  Embedding vector as array of floating-point numbers.

Examples:
  - Embed "machine learning" for search query
  - Use RETRIEVAL_DOCUMENT for indexing documents`,
    inputSchema: EmbedContentInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true
    }
  },
  async (params: EmbedContentInput) => {
    try {
      const content: Content = {
        parts: [{ text: params.text }]
      };

      const response = await geminiClient.embedContent(
        params.model,
        content,
        params.taskType,
        params.outputDimensionality
      );

      const output = {
        embedding: response.embedding.values,
        dimensions: response.embedding.values.length,
        model: params.model,
        taskType: params.taskType
      };

      if (params.response_format === ResponseFormat.JSON) {
        return {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
          structuredContent: output
        };
      }

      return {
        content: [{
          type: "text",
          text: `**Embedding Generated**
- Model: ${params.model}
- Dimensions: ${output.dimensions}
- Task Type: ${params.taskType || "default"}

First 5 values: [${output.embedding.slice(0, 5).map((v: number) => v.toFixed(6)).join(", ")}, ...]`
        }]
      };

    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        isError: true,
        content: [{ type: "text", text: `Error generating embedding: ${message}` }]
      };
    }
  }
);

// ============================================================================
// Tool: gemini_batch_embed
// ============================================================================

server.registerTool(
  "gemini_batch_embed",
  {
    title: "Batch Generate Embeddings",
    description: `Generate embeddings for multiple texts in one API call.

Efficiently embed multiple texts at once, reducing API calls.
Maximum 100 texts per batch.

Args:
  - model (string): Embedding model (default: gemini-embedding-001)
  - texts (string[]): Array of texts to embed (max 100)
  - taskType (string, optional): Task type for all texts
  - response_format ('json' | 'markdown'): Output format

Returns:
  Array of embedding vectors, one per input text.

Examples:
  - Embed multiple documents for indexing
  - Embed query variations for search`,
    inputSchema: BatchEmbedInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true
    }
  },
  async (params: BatchEmbedInput) => {
    try {
      const contents: Content[] = params.texts.map(text => ({
        parts: [{ text }]
      }));

      const response = await geminiClient.batchEmbedContents(
        params.model,
        contents,
        params.taskType
      );

      const output = {
        embeddings: response.embeddings.map((e: { values: number[] }, i: number) => ({
          index: i,
          dimensions: e.values.length,
          values: e.values
        })),
        count: response.embeddings.length,
        model: params.model
      };

      if (params.response_format === ResponseFormat.JSON) {
        return {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
          structuredContent: output
        };
      }

      return {
        content: [{
          type: "text",
          text: `**Batch Embeddings Generated**
- Model: ${params.model}
- Count: ${output.count}
- Dimensions per embedding: ${output.embeddings[0]?.dimensions || "N/A"}
- Task Type: ${params.taskType || "default"}`
        }]
      };

    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        isError: true,
        content: [{ type: "text", text: `Error in batch embedding: ${message}` }]
      };
    }
  }
);

// ============================================================================
// Tool: gemini_list_models
// ============================================================================

server.registerTool(
  "gemini_list_models",
  {
    title: "List Available Models",
    description: `List all available Gemini models.

Returns information about available models including their capabilities,
token limits, and supported generation methods.

Args:
  - pageSize (number): Models per page (1-1000, default: 50)
  - pageToken (string, optional): Pagination token
  - response_format ('markdown' | 'json'): Output format

Returns:
  List of available models with their specifications.`,
    inputSchema: ListModelsInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true
    }
  },
  async (params: ListModelsInput) => {
    try {
      const response = await geminiClient.listModels(params.pageSize, params.pageToken);

      if (params.response_format === ResponseFormat.JSON) {
        return {
          content: [{ type: "text", text: JSON.stringify(response, null, 2) }],
          structuredContent: response
        };
      }

      const modelList = response.models
        .map((m: Model) => formatModelInfo(m, ResponseFormat.MARKDOWN))
        .join("\n\n---\n\n");

      let text = `# Available Gemini Models\n\n${modelList}`;
      
      if (response.nextPageToken) {
        text += `\n\n---\n\n*More models available. Use pageToken: "${response.nextPageToken}"*`;
      }

      return { content: [{ type: "text", text: truncateIfNeeded(text) }] };

    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        isError: true,
        content: [{ type: "text", text: `Error listing models: ${message}` }]
      };
    }
  }
);

// ============================================================================
// Tool: gemini_get_model
// ============================================================================

server.registerTool(
  "gemini_get_model",
  {
    title: "Get Model Information",
    description: `Get detailed information about a specific Gemini model.

Returns model specifications including token limits, supported methods,
and default parameters.

Args:
  - model (string): Model name (e.g., 'gemini-2.5-flash')
  - response_format ('markdown' | 'json'): Output format

Returns:
  Detailed model information.`,
    inputSchema: GetModelInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true
    }
  },
  async (params: GetModelInput) => {
    try {
      const model = await geminiClient.getModel(params.model) as Model;

      if (params.response_format === ResponseFormat.JSON) {
        return {
          content: [{ type: "text", text: JSON.stringify(model, null, 2) }],
          structuredContent: model
        };
      }

      return {
        content: [{ type: "text", text: formatModelInfo(model, ResponseFormat.MARKDOWN) }]
      };

    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        isError: true,
        content: [{ type: "text", text: `Error getting model info: ${message}` }]
      };
    }
  }
);

// ============================================================================
// Tool: gemini_count_tokens
// ============================================================================

server.registerTool(
  "gemini_count_tokens",
  {
    title: "Count Tokens",
    description: `Count the number of tokens in text for a specific model.

Useful for estimating API costs and ensuring content fits within
model token limits.

Args:
  - model (string): Model for tokenization (default: gemini-2.5-flash)
  - text (string): Text to tokenize
  - response_format ('json' | 'markdown'): Output format

Returns:
  Token count for the input text.`,
    inputSchema: CountTokensInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true
    }
  },
  async (params: CountTokensInput) => {
    try {
      const response = await geminiClient.countTokens(params.model, {
        contents: [{ parts: [{ text: params.text }] }]
      });

      const output = {
        totalTokens: response.totalTokens,
        model: params.model,
        textLength: params.text.length
      };

      if (params.response_format === ResponseFormat.JSON) {
        return {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
          structuredContent: output
        };
      }

      return {
        content: [{
          type: "text",
          text: `**Token Count**
- Total Tokens: ${output.totalTokens.toLocaleString()}
- Text Length: ${output.textLength.toLocaleString()} characters
- Model: ${params.model}`
        }]
      };

    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        isError: true,
        content: [{ type: "text", text: `Error counting tokens: ${message}` }]
      };
    }
  }
);

// ============================================================================
// Server Entry Points
// ============================================================================

async function runStdio() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Gemini MCP server running on stdio");
}

async function runHTTP() {
  const app = express();
  app.use(express.json());

  app.post("/mcp", async (req, res) => {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true
    });
    res.on("close", () => transport.close());
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  const port = parseInt(process.env.PORT || "3000");
  app.listen(port, () => {
    console.error(`Gemini MCP server running on http://localhost:${port}/mcp`);
  });
}

// Choose transport based on environment
const transport = process.env.TRANSPORT || "stdio";
if (transport === "http") {
  runHTTP().catch(error => {
    console.error("Server error:", error);
    process.exit(1);
  });
} else {
  runStdio().catch(error => {
    console.error("Server error:", error);
    process.exit(1);
  });
}
