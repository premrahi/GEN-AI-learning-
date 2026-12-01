import path from "node:path";

// Every file tool operates inside this folder, relative to the project root.
export const workspaceRoot = path.resolve("generated-sites");

export default function safePath(relativePath) {
  const resolved = path.resolve(workspaceRoot, relativePath ?? ".");

  // Windows paths are case-insensitive, so compare lowercased.
  const inside =
    resolved.toLowerCase() === workspaceRoot.toLowerCase() ||
    resolved.toLowerCase().startsWith(
      `${workspaceRoot.toLowerCase()}${path.sep}`
    );

  if (!inside) {
    throw new Error("Access outside the generated-sites workspace is not allowed.");
  }

  return resolved;
}
