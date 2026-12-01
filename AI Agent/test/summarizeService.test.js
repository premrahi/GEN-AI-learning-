import assert from "node:assert/strict";
import test from "node:test";

import { summarizeService } from "../src/summarizeService.js";

function fakeClient(responses) {
  const calls = [];
  return {
    calls,
    chat: {
      completions: {
        create: async (input) => {
          calls.push(input);
          return responses[calls.length - 1];
        },
      },
    },
  };
}

test("summarize sends the expected prompt and model to Groq", async () => {
  const client = fakeClient([
    { choices: [{ message: { content: "Line one.\nLine two." } }] },
  ]);
  const service = summarizeService({ client, model: "test-model" });

  const result = await service.summarize("Printer is offline.");

  assert.equal(result, "Line one.\nLine two.");
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].model, "test-model");
  assert.equal(client.calls[0].tools, undefined); // summarize never uses tools
  assert.equal(client.calls[0].messages.length, 2);
  assert.equal(client.calls[0].messages[0].role, "system");
  assert.deepEqual(client.calls[0].messages[1], {
    role: "user",
    content: "Summarize this customer query:\n\nPrinter is offline.",
  });
});

test("summarize throws when Groq returns an empty summary", async () => {
  const client = fakeClient([{ choices: [{ message: { content: "" } }] }]);
  const service = summarizeService({ client, model: "test-model" });

  await assert.rejects(
    () => service.summarize("Printer is offline."),
    /Groq returned an empty response/,
  );
});

test("chat runs a tool call and feeds the result back to the model", async () => {
  const client = fakeClient([
    {
      choices: [
        {
          message: {
            role: "assistant",
            content: "",
            tool_calls: [
              {
                id: "call_1",
                type: "function",
                function: {
                  name: "calculate",
                  arguments: JSON.stringify({ operation: "add", a: 12, b: 30 }),
                },
              },
            ],
          },
        },
      ],
    },
    { choices: [{ message: { role: "assistant", content: "12 + 30 is 42." } }] },
  ]);
  const service = summarizeService({ client, model: "test-model" });

  const reply = await service.chat("What is 12 + 30?");

  assert.equal(reply, "12 + 30 is 42.");
  assert.equal(client.calls.length, 2);

  // The tool schema was advertised to the model.
  assert.ok(Array.isArray(client.calls[0].tools));
  assert.ok(client.calls[0].tools.some((t) => t.function.name === "calculate"));

  // The tool result was appended as a tool message.
  const secondCallMessages = client.calls[1].messages;
  const toolMessage = secondCallMessages.find((m) => m.role === "tool");
  assert.equal(toolMessage.tool_call_id, "call_1");
  assert.equal(toolMessage.content, "42");
});

test("chat keeps tool calls and results in the conversation history", async () => {
  const client = fakeClient([
    {
      choices: [
        {
          message: {
            role: "assistant",
            content: "",
            tool_calls: [
              {
                id: "call_1",
                type: "function",
                function: {
                  name: "calculate",
                  arguments: JSON.stringify({ operation: "multiply", a: 3, b: 3 }),
                },
              },
            ],
          },
        },
      ],
    },
    { choices: [{ message: { role: "assistant", content: "9." } }] },
    { choices: [{ message: { role: "assistant", content: "Anytime!" } }] },
  ]);
  const service = summarizeService({ client, model: "test-model" });

  await service.chat("3 times 3?");
  const reply = await service.chat("Thanks!");

  assert.equal(reply, "Anytime!");
  // Second turn: the history the model receives includes the earlier tool
  // messages, so follow-up questions keep their context.
  const lastMessages = client.calls[2].messages; // 0,1 = first chat; 2 = second chat's first request
  assert.ok(lastMessages.some((m) => m.role === "tool"));
});
