#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
    ListToolsRequestSchema,
      Tool,
      } from "@modelcontextprotocol/sdk/types.js";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
if (!GEMINI_API_KEY) {
    console.error("Error: GEMINI_API_KEY environment variable is required");
    process.exit(1);
}

const GEMINI_CHAT_TOOL: Tool = {
    name: "gemini_chat",
    description: "Engages in a conversation using Google Gemini API",
    inputSchema: {
        type: "object",
        properties: {
            messages: {
                type: "array",
                items: {
                    type: "object",
                    properties: {
                        role: { type: "string", description: "user or model" },
                        content: { type: "string", description: "message content" },
                      },
                    required: ["role", "content"],
                  },
              },
            model: {
                type: "string",
                default: "gemini-2.0-flash-exp",
              },
            temperature: { type: "number", default: 1.0 },
          },
        required: ["messages"],
      },
};

const GEMINI_VISION_TOOL: Tool = {
    name: "gemini_vision",
    description: "Analyzes images using Gemini Vision",
    inputSchema: {
        type: "object",
        properties: {
            prompt: { type: "string" },
            imageUrl: { type: "string" },
            imageData: { type: "string" },
            mimeType: { type: "string", default: "image/jpeg" },
            model: { type: "string", default: "gemini-2.0-flash-exp" },
          },
        required: ["prompt"],
      },
};

const GEMINI_THINKING_TOOL: Tool = {
    name: "gemini_thinking",
    description: "Deep reasoning with Gemini Thinking model",
    inputSchema: {
        type: "object",
        properties: {
            problem: { type: "string" },
            thinkingType: {
                type: "string",
                enum: ["analytical", "creative", "logical", "strategic", "general"],
                default: "general",
              },
            model: { type: "string", default: "gemini-2.0-flash-thinking-exp" },
          },
        required: ["problem"],
      },
};

function convertMessagesToGeminiFormat(messages: Array<{ role: string; content: string }>) {
    return messages.map(msg => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }]
      }));
}

async function performGeminiRequest(
    contents: any[],
    model: string = "gemini-2.0-flash-exp",
    generationConfig: any = {}
): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
    
    const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            contents,
            generationConfig,
          }),
      });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Gemini API error: ${response.status} ${response.statusText}\n${errorText}`);
      }

    const data = await response.json();
    const candidate = data.candidates[0];
    return candidate.content.parts.map((part: any) => part.text || "").join("");
}

async function handleChatTool(args: any): Promise<string> {
    const { messages, model = "gemini-2.0-flash-exp", temperature = 1.0 } = args;
    const geminiMessages = convertMessagesToGeminiFormat(messages);
    return await performGeminiRequest(geminiMessages, model, { temperature, maxOutputTokens: 8192 });
}

async function handleVisionTool(args: any): Promise<string> {
    const { prompt, imageUrl, imageData, mimeType = "image/jpeg", model = "gemini-2.0-flash-exp" } = args;
    
    let imagePart: any;
    if (imageData) {
        imagePart = {
            inlineData: {
                mimeType,
                data: imageData.replace(/^data:image\/\w+;base64,/, '')
              }
          };
      } else if (imageUrl) {
        const imageResponse = await fetch(imageUrl);
        const imageBuffer = await imageResponse.arrayBuffer();
        const base64Image = Buffer.from(imageBuffer).toString('base64');
        imagePart = { inlineData: { mimeType, data: base64Image } };
      }

    const contents = [{ role: "user", parts: [{ text: prompt }, imagePart] }];
    return await performGeminiRequest(contents, model);
}

async function handleThinkingTool(args: any): Promise<string> {
    const { problem, thinkingType = "general", model = "gemini-2.0-flash-thinking-exp" } = args;
    
    const systemPrompts = {
        analytical: "You are an analytical thinker. Break down problems into components.",
        creative: "You are a creative problem solver. Think outside the box.",
        logical: "You are a logical reasoning expert. Use formal logic.",
        strategic: "You are a strategic thinker. Consider long-term implications.",
        general: "You are a deep thinking assistant. Analyze thoroughly.",
      };

    const systemPrompt = systemPrompts[thinkingType as keyof typeof systemPrompts] || systemPrompts.general;
    const contents = [{ role: "user", parts: [{ text: `${systemPrompt}\n\n${problem}` }] }];
    return await performGeminiRequest(contents, model, { temperature: 1.0, maxOutputTokens: 8192 });
}

const server = new Server(
    { name: "gemini-mcp-server", version: "1.0.0" },
    { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [GEMINI_CHAT_TOOL, GEMINI_VISION_TOOL, GEMINI_THINKING_TOOL],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
    try {
        const { name, arguments: args } = request.params;
        let result: string;

        switch (name) {
            case "gemini_chat": result = await handleChatTool(args); break;
            case "gemini_vision": result = await handleVisionTool(args); break;
            case "gemini_thinking": result = await handleThinkingTool(args); break;
            default:
              return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
            }

        return { content: [{ type: "text", text: result }], isError: false };
      } catch (error) {
        return {
            content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
            isError: true,
          };
        }
});

async function runServer() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Gemini MCP Server running on stdio");
}

runServer().catch(console.error);

