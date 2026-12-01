// Tool schemas (Groq/OpenAI function-calling format) for the chat tools.
// The executor functions live in the sibling tool files and are wired up
// in src/tools/toolRegistry.js — this file only describes them to the model.

export const chatTools = [
  {
    type: "function",
    function: {
      name: "calculate",
      description: "Performs arithmetic calculations. Supported operations: add, subtract, multiply, divide, mod, power.",
      parameters: {
        type: "object",
        properties: {
          operation: { type: "string", description: "Operation: add, subtract, multiply, divide, mod, power" },
          a: { type: "number", description: "First number" },
          b: { type: "number", description: "Second number" },
        },
        required: ["operation", "a", "b"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "currentWeather",
      description: "Get the current weather of a city.",
      parameters: {
        type: "object",
        properties: { city: { type: "string", description: "Name of the city" } },
        required: ["city"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "getExchangeRate",
      description: "Gets the latest exchange rate between two currencies.",
      parameters: {
        type: "object",
        properties: {
          from: { type: "string", description: "Source currency code, for example USD" },
          to: { type: "string", description: "Target currency code, for example INR" },
        },
        required: ["from", "to"],
      },
    },
  },
];
