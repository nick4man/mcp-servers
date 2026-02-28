import { GEMINI_API_BASE_URL } from "../constants.js";
import type {
  GenerateContentRequest,
  GenerateContentResponse,
  EmbedContentRequest,
  EmbedContentResponse,
  BatchEmbedContentsResponse,
  ListModelsResponse,
  CountTokensRequest,
  CountTokensResponse,
  GeminiError,
  Content
} from "../types.js";

export class GeminiApiClient {
  private apiKey: string;
  private baseUrl: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.baseUrl = GEMINI_API_BASE_URL;
  }

  private async makeRequest<T>(
    endpoint: string,
    method: "GET" | "POST" = "GET",
    body?: unknown
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "x-goog-api-key": this.apiKey
    };

    const options: RequestInit = {
      method,
      headers
    };

    if (body && method === "POST") {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    
    if (!response.ok) {
      const errorData = await response.json() as GeminiError;
      throw new Error(
        `Gemini API Error (${errorData.error.code}): ${errorData.error.message}`
      );
    }

    return response.json() as Promise<T>;
  }

  async generateContent(
    model: string,
    request: GenerateContentRequest
  ): Promise<GenerateContentResponse> {
    return this.makeRequest<GenerateContentResponse>(
      `/models/${model}:generateContent`,
      "POST",
      request
    );
  }

  async embedContent(
    model: string,
    content: Content,
    taskType?: string,
    outputDimensionality?: number
  ): Promise<EmbedContentResponse> {
    const request: EmbedContentRequest = {
      model: `models/${model}`,
      content,
      ...(taskType && { taskType }),
      ...(outputDimensionality && { outputDimensionality })
    };

    return this.makeRequest<EmbedContentResponse>(
      `/models/${model}:embedContent`,
      "POST",
      request
    );
  }

  async batchEmbedContents(
    model: string,
    contents: Content[],
    taskType?: string
  ): Promise<BatchEmbedContentsResponse> {
    const requests = contents.map(content => ({
      model: `models/${model}`,
      content,
      ...(taskType && { taskType })
    }));

    return this.makeRequest<BatchEmbedContentsResponse>(
      `/models/${model}:batchEmbedContents`,
      "POST",
      { requests }
    );
  }

  async listModels(pageSize?: number, pageToken?: string): Promise<ListModelsResponse> {
    const params = new URLSearchParams();
    if (pageSize) params.set("pageSize", pageSize.toString());
    if (pageToken) params.set("pageToken", pageToken);
    
    const queryString = params.toString();
    const endpoint = `/models${queryString ? `?${queryString}` : ""}`;
    
    return this.makeRequest<ListModelsResponse>(endpoint);
  }

  async getModel(model: string): Promise<unknown> {
    return this.makeRequest(`/models/${model}`);
  }

  async countTokens(
    model: string,
    request: CountTokensRequest
  ): Promise<CountTokensResponse> {
    return this.makeRequest<CountTokensResponse>(
      `/models/${model}:countTokens`,
      "POST",
      request
    );
  }
}
