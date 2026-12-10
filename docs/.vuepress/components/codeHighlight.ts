/**
 * 轻量零依赖前端语法高亮器（支持 Python / JSON / Bash / JS / TS）
 * 配合 index.scss 中的 .hl-* 浅色/暗色双主题配色，为组件内代码块提供 IDE 级高亮
 */

const PY_KEYWORDS = new Set([
  "False", "None", "True", "and", "as", "assert", "async", "await",
  "break", "class", "continue", "def", "del", "elif", "else", "except",
  "finally", "for", "from", "global", "if", "import", "in", "is",
  "lambda", "nonlocal", "not", "or", "pass", "raise", "return", "try",
  "while", "with", "yield", "match", "case",
]);

const PY_BUILTINS = new Set([
  "print", "len", "range", "str", "int", "float", "bool", "list", "dict",
  "set", "tuple", "enumerate", "zip", "map", "filter", "sorted", "reversed",
  "min", "max", "sum", "abs", "round", "isinstance", "type", "getattr",
  "setattr", "hasattr", "open", "super", "Exception", "ValueError", "KeyError",
  "TypeError", "RuntimeError", "self", "cls",
]);

const JS_KEYWORDS = new Set([
  "const", "let", "var", "function", "return", "if", "else", "for", "while",
  "async", "await", "try", "catch", "finally", "throw", "new", "class",
  "extends", "import", "from", "export", "default", "interface", "type",
  "true", "false", "null", "undefined", "switch", "case", "break", "continue",
]);

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function highlightPython(code: string): string {
  const tokenRe =
    /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|f?"(?:\\.|[^"\\\n])*"|f?'(?:\\.|[^'\\\n])*')|(@[A-Za-z_]\w*)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)(?=\s*\()|(\b[A-Za-z_]\w*\b)/g;

  let out = "";
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = tokenRe.exec(code)) !== null) {
    if (m.index > lastIdx) {
      out += escapeHtml(code.slice(lastIdx, m.index));
    }
    const [full, comment, str, decorator, num, fnCall, ident] = m;
    if (comment) {
      out += `<span class="hl-cm">${escapeHtml(comment)}</span>`;
    } else if (str) {
      out += `<span class="hl-str">${escapeHtml(str)}</span>`;
    } else if (decorator) {
      out += `<span class="hl-dec">${escapeHtml(decorator)}</span>`;
    } else if (num) {
      out += `<span class="hl-num">${escapeHtml(num)}</span>`;
    } else if (fnCall) {
      if (PY_KEYWORDS.has(fnCall)) {
        out += `<span class="hl-kw">${escapeHtml(fnCall)}</span>`;
      } else if (PY_BUILTINS.has(fnCall)) {
        out += `<span class="hl-bi">${escapeHtml(fnCall)}</span>`;
      } else {
        out += `<span class="hl-fn">${escapeHtml(fnCall)}</span>`;
      }
    } else if (ident) {
      if (PY_KEYWORDS.has(ident)) {
        out += `<span class="hl-kw">${escapeHtml(ident)}</span>`;
      } else if (PY_BUILTINS.has(ident)) {
        out += `<span class="hl-bi">${escapeHtml(ident)}</span>`;
      } else {
        out += escapeHtml(ident);
      }
    } else {
      out += escapeHtml(full);
    }
    lastIdx = tokenRe.lastIndex;
  }

  if (lastIdx < code.length) {
    out += escapeHtml(code.slice(lastIdx));
  }
  return out;
}

function highlightJson(code: string): string {
  const tokenRe = /("(?:\\.|[^"\\])*")\s*:|("(?:\\.|[^"\\])*")|(\b(?:true|false|null)\b)|(-?\b\d+(?:\.\d+)?\b)/g;
  let out = "";
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = tokenRe.exec(code)) !== null) {
    if (m.index > lastIdx) {
      out += escapeHtml(code.slice(lastIdx, m.index));
    }
    const [full, keyStr, valStr, lit, num] = m;
    if (keyStr) {
      out += `<span class="hl-key">${escapeHtml(keyStr)}</span>:`;
    } else if (valStr) {
      out += `<span class="hl-str">${escapeHtml(valStr)}</span>`;
    } else if (lit) {
      out += `<span class="hl-kw">${escapeHtml(lit)}</span>`;
    } else if (num) {
      out += `<span class="hl-num">${escapeHtml(num)}</span>`;
    } else {
      out += escapeHtml(full);
    }
    lastIdx = tokenRe.lastIndex;
  }

  if (lastIdx < code.length) {
    out += escapeHtml(code.slice(lastIdx));
  }
  return out;
}

function highlightJs(code: string): string {
  const tokenRe =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_$][\w$]*\b)(?=\s*\()|(\b[A-Za-z_$][\w$]*\b)/g;
  let out = "";
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = tokenRe.exec(code)) !== null) {
    if (m.index > lastIdx) {
      out += escapeHtml(code.slice(lastIdx, m.index));
    }
    const [full, comment, str, num, fnCall, ident] = m;
    if (comment) {
      out += `<span class="hl-cm">${escapeHtml(comment)}</span>`;
    } else if (str) {
      out += `<span class="hl-str">${escapeHtml(str)}</span>`;
    } else if (num) {
      out += `<span class="hl-num">${escapeHtml(num)}</span>`;
    } else if (fnCall) {
      out += JS_KEYWORDS.has(fnCall)
        ? `<span class="hl-kw">${escapeHtml(fnCall)}</span>`
        : `<span class="hl-fn">${escapeHtml(fnCall)}</span>`;
    } else if (ident) {
      out += JS_KEYWORDS.has(ident)
        ? `<span class="hl-kw">${escapeHtml(ident)}</span>`
        : escapeHtml(ident);
    } else {
      out += escapeHtml(full);
    }
    lastIdx = tokenRe.lastIndex;
  }

  if (lastIdx < code.length) {
    out += escapeHtml(code.slice(lastIdx));
  }
  return out;
}

const JAVA_KEYWORDS = new Set([
  "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char",
  "class", "const", "continue", "default", "do", "double", "else", "enum",
  "extends", "final", "finally", "float", "for", "if", "implements", "import",
  "instanceof", "int", "interface", "long", "new", "package", "private",
  "protected", "public", "record", "return", "sealed", "short", "static",
  "super", "switch", "synchronized", "this", "throw", "throws", "try", "var",
  "void", "while", "yield", "true", "false", "null",
]);

const JAVA_TYPES = new Set([
  "String", "Object", "List", "Map", "Set", "ArrayList", "HashMap", "LinkedHashMap",
  "Integer", "Double", "Boolean", "Long", "Optional", "Duration", "Pattern",
  "Matcher", "CompletableFuture", "HttpClient", "HttpRequest", "HttpResponse",
  "URI", "Instant", "RuntimeException", "IllegalArgumentException", "Exception",
]);

function highlightJava(code: string): string {
  const tokenRe =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(@[A-Za-z_]\w*)|(\b\d+(?:\.\d+)?[fFdDlL]?\b)|(\b[A-Za-z_]\w*\b)(?=\s*\()|(\b[A-Za-z_]\w*\b)/g;
  let out = "";
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = tokenRe.exec(code)) !== null) {
    if (m.index > lastIdx) {
      out += escapeHtml(code.slice(lastIdx, m.index));
    }
    const [full, comment, str, annot, num, fnCall, ident] = m;
    if (comment) {
      out += `<span class="hl-cm">${escapeHtml(comment)}</span>`;
    } else if (str) {
      out += `<span class="hl-str">${escapeHtml(str)}</span>`;
    } else if (annot) {
      out += `<span class="hl-dec">${escapeHtml(annot)}</span>`;
    } else if (num) {
      out += `<span class="hl-num">${escapeHtml(num)}</span>`;
    } else if (fnCall) {
      out += JAVA_KEYWORDS.has(fnCall)
        ? `<span class="hl-kw">${escapeHtml(fnCall)}</span>`
        : `<span class="hl-fn">${escapeHtml(fnCall)}</span>`;
    } else if (ident) {
      if (JAVA_KEYWORDS.has(ident)) {
        out += `<span class="hl-kw">${escapeHtml(ident)}</span>`;
      } else if (JAVA_TYPES.has(ident)) {
        out += `<span class="hl-bi">${escapeHtml(ident)}</span>`;
      } else {
        out += escapeHtml(ident);
      }
    } else {
      out += escapeHtml(full);
    }
    lastIdx = tokenRe.lastIndex;
  }

  if (lastIdx < code.length) {
    out += escapeHtml(code.slice(lastIdx));
  }
  return out;
}

export function highlightCode(code: string, lang = "python"): string {
  if (!code) return "";
  const l = (lang || "python").toLowerCase().trim();
  if (l === "json" || l === "jsonc") return highlightJson(code);
  if (l === "java") return highlightJava(code);
  if (l === "js" || l === "javascript" || l === "ts" || l === "typescript") return highlightJs(code);
  if (l === "text" || l === "txt" || l === "plain") return escapeHtml(code);
  return highlightPython(code);
}
