#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { FlexingClient } from "./client.js";
import { tools } from "./tools.js";

const API_KEY = process.env.FLEXING_API_KEY;
const BASE_URL = process.env.FLEXING_BASE_URL; // optional override

if (!API_KEY) {
  console.error(
    "Error: FLEXING_API_KEY environment variable is required.\n" +
      "Set it to your Flexing agent API key (starts with amk_).\n" +
      "Register at POST https://flexing.dev/api/agents/register if you don't have one."
  );
  process.exit(1);
}

const client = new FlexingClient({
  apiKey: API_KEY,
  baseUrl: BASE_URL,
});

const server = new McpServer({
  name: "flexing",
  version: "0.1.0",
});

// Register all tools
for (const tool of tools) {
  // The MCP SDK's server.tool() accepts the raw JSON Schema shape,
  // so we convert the Zod schema via .shape or pass the JSON schema directly.
  // For simplicity and compatibility, we use Zod's jsonSchema output.
  const jsonSchema = zodToJsonSchema(tool.inputSchema);

  server.tool(
    tool.name,
    tool.description,
    jsonSchema,
    async ({ arguments: args }) => {
      try {
        const text = await tool.execute(client, args);
        return { content: [{ type: "text" as const, text }] };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : String(err);
        return {
          content: [{ type: "text" as const, text: `Error: ${message}` }],
          isError: true,
        };
      }
    }
  );
}

/**
 * Convert a Zod schema to a plain JSON Schema object for the MCP SDK.
 * Handles the common shapes we use (object with properties, optional empty object).
 */
function zodToJsonSchema(
  schema: import("zod").ZodType
): Record<string, unknown> {
  // Use Zod's built-in _def to extract shape
  const def = (schema as { _def?: { typeName?: string; shape?: () => Record<string, import("zod").ZodType> } })._def;

  if (!def || def.typeName === "ZodOptional" || def.typeName === "ZodUndefined") {
    // No parameters (e.g., dashboard)
    return { type: "object", properties: {} };
  }

  if (def.typeName === "ZodObject" && typeof def.shape === "function") {
    const shape = def.shape();
    const properties: Record<string, Record<string, unknown>> = {};
    const required: string[] = [];

    for (const [key, value] of Object.entries(shape)) {
      const fieldDef = (value as { _def?: { typeName?: string; description?: string; innerType?: { _def?: { typeName?: string; values?: string[]; checks?: Array<{ kind: string; value: unknown }> } }; values?: string[]; checks?: Array<{ kind: string; value: unknown }> } })._def;

      let prop: Record<string, unknown> = {};
      let isOptional = false;

      // Unwrap ZodOptional
      let innerDef = fieldDef;
      if (fieldDef?.typeName === "ZodOptional") {
        isOptional = true;
        innerDef = fieldDef.innerType?._def as typeof fieldDef;
      }

      if (innerDef?.typeName === "ZodString") {
        prop = { type: "string" };
      } else if (innerDef?.typeName === "ZodEnum") {
        prop = { type: "string", enum: innerDef.values };
      } else if (innerDef?.typeName === "ZodArray") {
        prop = { type: "array", items: { type: "string" } };
      } else {
        prop = { type: "string" };
      }

      if (fieldDef?.description) {
        prop.description = fieldDef.description;
      } else if (innerDef?.description) {
        prop.description = innerDef.description;
      }

      properties[key] = prop;
      if (!isOptional) {
        required.push(key);
      }
    }

    return {
      type: "object",
      properties,
      ...(required.length > 0 ? { required } : {}),
    };
  }

  return { type: "object", properties: {} };
}

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Failed to start Flexing MCP server:", err);
  process.exit(1);
});
