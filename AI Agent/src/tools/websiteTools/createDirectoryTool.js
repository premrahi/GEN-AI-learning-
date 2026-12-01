import fs from "node:fs/promises";
import safePath from "./safePathTool.js";

export default async function createDirectory({ path: relativePath }) {
  try {
    await fs.mkdir(safePath(relativePath), { recursive: true });
    return `Directory created successfully: ${relativePath}`;
  } catch (e) {
    return `Failed to create directory: ${e.message}`;
  }
}
