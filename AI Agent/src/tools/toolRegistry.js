import { calculate } from "./chatTools/calculatorTool.js";
import { currentWeather } from "./chatTools/weatherTool.js";
import { getExchangeRate } from "./chatTools/currencyExchangeTool.js";
import createDirectory from "./websiteTools/createDirectoryTool.js";
import { writeFile, readFile, listFiles, websiteTools } from "./websiteTools/fileTools.js";
import { chatTools } from "./chatTools/chatToolConfig.js";

// Tool name -> executor function. The model only ever sends us a name +
// JSON arguments; this map is where the name becomes real work.
const executors = {
  calculate,
  currentWeather,
  getExchangeRate,
  createDirectory,
  writeFile,
  readFile,
  listFiles,
};

// Everything the model is allowed to call, in Groq/OpenAI tool format.
export const allTools = [...chatTools, ...websiteTools];

export async function runTool(name, args) {
  const executor = executors[name];
  if (!executor) {
    throw new Error(`Unknown tool: ${name}`);
  }
  return await executor(args ?? {});
}
