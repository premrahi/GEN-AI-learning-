import path from "node:path";
import fs from "node:fs/promises";
import tool from "../toolConfig.js";
import safePath, { workspaceRoot } from "./safePathTool.js";

export async function writeFile({ path: relativePath, content }) {
  try {
    const file = safePath(relativePath);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, content, "utf8");
    return `File written successfully: ${relativePath}`;
  } catch (e) {
    return `Failed to write file: ${e.message}`;
  }
}

export async function readFile({ path: relativePath }) {
  try {
    return await fs.readFile(safePath(relativePath), "utf8");
  } catch (e) {
    return `Failed to read file ${relativePath}: ${e.message}`;
  }
}

export async function listFiles({ path: relativePath = "." } = {}) {
  try {
    const directory = safePath(relativePath);
    try {
      await fs.access(directory);
    } catch {
      return `Directory does not exist: ${relativePath}`;
    }

    const files = [];
    async function walk(current) {
      for (const entry of await fs.readdir(current, { withFileTypes: true })) {
        const item = path.join(current, entry.name);
        files.push(path.relative(workspaceRoot, item));
        if (entry.isDirectory()) await walk(item);
      }
    }
    await walk(directory);

    return files.length ? files.join("\n") : "(empty)";
  } catch (error) {
    return `Failed to list files: ${error.message}`;
  }
}

export const websiteTools = [
  tool("createDirectory", "Creates a new directory inside the website workspace.", {
    path: { type: "string", description: "Relative directory path, for example brewlab" },
  }),
  tool("writeFile", "Creates or overwrites a text file inside the website workspace. Use this to create HTML, CSS and JavaScript files.", {
    path: { type: "string", description: "Relative file path, for example brewlab/index.html" },
    content: { type: "string", description: "Complete content that should be written into the file" },
  }),
  tool("readFile", "Reads the contents of an existing file from the website workspace.", {
    path: { type: "string", description: "Relative file path" },
  }),
  tool("listFiles", "Lists all files and directories inside a website project.", {
    path: { type: "string", description: "Relative directory path, for example brewlab" },
  }),
];
