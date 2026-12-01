import Groq from "groq-sdk";
import "dotenv/config";
import { allTools, runTool } from "./tools/toolRegistry.js";

const DEFAULT_MODEL = "openai/gpt-oss-120b";
const MAX_HISTORY = 20;
const MAX_TOOL_ROUNDS = 5;

// Trim old messages, but never cut an assistant tool_calls message away
// from its tool results — the API rejects orphaned tool messages.
function trimHistory(history, max) {
  let start = Math.max(0, history.length - max);
  while (start < history.length) {
    const m = history[start];
    const isToolResult = m.role === "tool";
    const isAssistantWithToolCalls =
      m.role === "assistant" &&
      Array.isArray(m.tool_calls) &&
      m.tool_calls.length > 0 &&
      history[start + 1]?.role === "tool";

    if (isToolResult || isAssistantWithToolCalls) {
      start += 1; // drop the whole group
    } else {
      break;
    }
  }
  return history.slice(start);
}

export function summarizeService({
  client = new Groq({ apiKey: process.env.GROQ_API_KEY }),
  model = process.env.GROQ_MODEL || DEFAULT_MODEL,
  chatPrompt = `You are an AI assistant who resolves user queries. Remember what the USER tells you during the conversation.

  If the customer is angry or frustrated, use words like "I understand your frustration", "I am really sorry" etc to ease out the user.
  Always use a polite tone.

  Follow these rules:
  1. For any arithmetic calculation, always use the calculate tool. Never do math yourself.
  2. Use currentWeather for weather questions and getExchangeRate for currency rates. Never guess these.
  3. When the user asks you to create files, folders or a small website, use the file tools (createDirectory, writeFile, readFile, listFiles). Everything is created inside the generated-sites workspace.
  4. Always reply in natural language, never dump raw tool output.

  Keep replies short and polite.`,
  context = "",
} = {}) {
  const history = [];

  const withContext = (prompt) =>
    context
      ? `${prompt}\n\nUse this background context when relevant:\n${context}`
      : prompt;

  // Sends `messages` to Groq. When useTools is true the model may call tools;
  // each tool result is appended and the request repeats until the model
  // produces a final natural-language answer (or MAX_TOOL_ROUNDS is hit).
  // Every intermediate message stays in `messages`, so callers can persist it.
  async function ask(messages, { useTools = false } = {}) {
    const request = { model, messages };
    if (useTools && allTools.length > 0) {
      request.tools = allTools;
    }

    let response = await client.chat.completions.create(request);

    for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
      const message = response.choices?.[0]?.message;
      if (!message) {
        throw new Error("Groq returned an empty response.");
      }

      const toolCalls = message.tool_calls ?? [];
      if (!useTools || toolCalls.length === 0) {
        if (!message.content) {
          throw new Error("Groq returned an empty response.");
        }
        return message.content;
      }

      // Keep only the standard fields — echoing SDK-only extras (like
      // reasoning) back can make the API reject the request.
      messages.push({
        role: "assistant",
        content: message.content ?? "",
        tool_calls: toolCalls,
      });

      for (const call of toolCalls) {
        let result;
        try {
          const args = JSON.parse(call.function.arguments || "{}");
          result = await runTool(call.function.name, args);
        } catch (err) {
          result = `Tool error: ${err.message}`;
        }

        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: String(result),
        });
      }

      response = await client.chat.completions.create({ ...request, messages });
    }

    const final = response.choices?.[0]?.message?.content;
    if (!final) {
      throw new Error("Groq returned an empty response.");
    }
    return final;
  }

  return {
    async chat(message) {
      history.push({ role: "user", content: message });

      try {
        const conversation = [
          { role: "system", content: withContext(chatPrompt) },
          ...trimHistory(history, MAX_HISTORY),
        ];

        // Everything the tool loop appends beyond this point is new context
        // that belongs in the persistent history too.
        const newMessagesStart = conversation.length;
        const reply = await ask(conversation, { useTools: true });

        for (const m of conversation.slice(newMessagesStart)) {
          history.push(m);
        }

        return reply;
      } catch (err) {
        history.pop(); // drop the user message so a retry stays clean
        throw err;
      }
    },

    async summarize(ticket) {
      return ask([
        {
          role: "system",
          content: `You are a smart customer service assistant who resolves customer queries, summarize the customer query.

          use professional language
          `,
        },
        {
          role: "user",
          content: `Summarize this customer query:\n\n${ticket}`,
        },
      ]);
    },
  };
}
