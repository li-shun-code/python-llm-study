#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import DOMPurify from "dompurify";

// Provide a minimal DOMPurify shim so mermaid.parse can run in Node without a browser.
if (typeof DOMPurify.addHook !== "function") {
  DOMPurify.addHook = () => {};
}
if (typeof DOMPurify.removeHook !== "function") {
  DOMPurify.removeHook = () => {};
}
if (typeof DOMPurify.sanitize !== "function") {
  DOMPurify.sanitize = (str) => String(str);
}

const { default: mermaid } = await import("mermaid");
mermaid.initialize({ startOnLoad: false });

const ROOT_DIR = process.cwd();
const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  ".temp",
  ".cache",
  "dist",
  ".venv",
  "__pycache__",
]);

function walkMarkdownFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkMarkdownFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      results.push(fullPath);
    }
  }
  return results;
}

function extractMermaidBlocks(content) {
  const lines = content.split(/\r?\n/);
  const blocks = [];
  let inMermaid = false;
  let fence = "";
  let startLine = 0;
  let blockLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!inMermaid) {
      const openMatch = trimmed.match(/^(`{3,}|~{3,})\s*mermaid\b.*$/i);
      if (openMatch) {
        inMermaid = true;
        fence = openMatch[1];
        startLine = i + 1;
        blockLines = [];
      }
    } else {
      const closeRegex = new RegExp(`^${fence[0]}{${fence.length},}\\s*$`);
      if (closeRegex.test(trimmed)) {
        inMermaid = false;
        blocks.push({
          startLine,
          endLine: i + 1,
          code: blockLines.join("\n"),
        });
      } else {
        blockLines.push(line);
      }
    }
  }

  if (inMermaid) {
    blocks.push({
      startLine,
      endLine: lines.length,
      code: blockLines.join("\n"),
      unclosed: true,
    });
  }

  return blocks;
}

const targetArgs = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const targets =
  targetArgs.length > 0
    ? targetArgs.map((p) => path.resolve(ROOT_DIR, p))
    : [path.join(ROOT_DIR, "docs")];

const mdFiles = [];
for (const target of targets) {
  if (!fs.existsSync(target)) continue;
  const stat = fs.statSync(target);
  if (stat.isFile() && target.endsWith(".md")) {
    mdFiles.push(target);
  } else if (stat.isDirectory()) {
    mdFiles.push(...walkMarkdownFiles(target));
  }
}

let totalBlocks = 0;
const failures = [];

for (const file of mdFiles) {
  const relPath = path.relative(ROOT_DIR, file);
  const content = fs.readFileSync(file, "utf8");
  const blocks = extractMermaidBlocks(content);

  for (const block of blocks) {
    totalBlocks++;
    if (block.unclosed) {
      failures.push({
        file: relPath,
        line: block.startLine,
        message: "Unclosed mermaid code fence",
        code: block.code,
      });
      continue;
    }

    if (!block.code.trim()) {
      failures.push({
        file: relPath,
        line: block.startLine,
        message: "Empty mermaid diagram block",
        code: block.code,
      });
      continue;
    }

    try {
      await mermaid.parse(block.code);
    } catch (err) {
      failures.push({
        file: relPath,
        line: block.startLine,
        message: err instanceof Error ? err.message : String(err),
        code: block.code,
      });
    }
  }
}

if (failures.length > 0) {
  console.error(
    `\n[Mermaid Gate] FAILED: ${failures.length} error(s) found across ${totalBlocks} diagram(s) in ${mdFiles.length} file(s).\n`
  );
  for (const fail of failures) {
    console.error(`✖ ${fail.file}:${fail.line}`);
    const summary = fail.message
      .split("\n")
      .slice(0, 6)
      .map((l) => `  ${l}`)
      .join("\n");
    console.error(summary);
    console.error("");
  }
  process.exit(1);
}

console.log(
  `[Mermaid Gate] PASSED: ${totalBlocks} Mermaid diagram(s) across ${mdFiles.length} file(s) are valid.`
);
