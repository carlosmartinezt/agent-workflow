function stripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\" && quote === '"') {
        i++;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

function splitInline(inner) {
  const parts = [];
  let cur = "";
  let quote = null;
  let depth = 0;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (quote) {
      cur += ch;
      if (ch === "\\" && quote === '"' && i + 1 < inner.length) {
        cur += inner[++i];
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === "[" || ch === "{") {
      depth++;
      cur += ch;
    } else if (ch === "]" || ch === "}") {
      depth--;
      cur += ch;
    } else if (ch === "," && depth === 0) {
      parts.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim().length > 0) parts.push(cur.trim());
  return parts;
}

function parseScalar(raw) {
  const s = raw.trim();
  if (s === "") return "";
  if (s === "true") return true;
  if (s === "false") return false;
  if (s === "null" || s === "~") return null;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (s === "[]") return [];
  if (s === "{}") return {};

  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    return JSON.parse(s);
  }
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (s.startsWith("[") && s.endsWith("]")) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return splitInline(inner).map(parseScalar);
  }
  if (s.startsWith("{") && s.endsWith("}")) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return {};
    const obj = {};
    for (const pair of splitInline(inner)) {
      const idx = findKeyColon(pair);
      if (idx < 0) throw new Error(`Invalid inline mapping entry: ${pair}`);
      const k = parseKey(pair.slice(0, idx));
      obj[k] = parseScalar(pair.slice(idx + 1));
    }
    return obj;
  }
  return s;
}

function findKeyColon(text) {
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === "\\" && quote === '"') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === ":" && (i + 1 === text.length || /\s/.test(text[i + 1]))) {
      return i;
    }
  }
  return -1;
}

function parseKey(raw) {
  const s = raw.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return parseScalar(s);
  }
  return s;
}

function tokenize(input) {
  const lines = [];
  const rawLines = input.replace(/\r\n/g, "\n").split("\n");
  for (let i = 0; i < rawLines.length; i++) {
    const cleaned = stripComment(rawLines[i]).replace(/\s+$/, "");
    if (!cleaned.trim()) continue;
    const indent = cleaned.length - cleaned.trimStart().length;
    lines.push({ lineNo: i + 1, indent, text: cleaned.trimStart() });
  }
  return lines;
}

function parseBlock(lines, startIdx, minIndent) {
  if (startIdx >= lines.length) return [null, startIdx];
  const first = lines[startIdx];
  if (first.indent < minIndent) return [null, startIdx];
  if (first.text === "-" || first.text.startsWith("- ")) {
    return parseSeq(lines, startIdx, first.indent);
  }
  return parseMap(lines, startIdx, first.indent);
}

function parseSeq(lines, startIdx, seqIndent) {
  const arr = [];
  let i = startIdx;
  while (i < lines.length) {
    const line = lines[i];
    if (line.indent < seqIndent) break;
    if (line.indent > seqIndent) {
      throw new Error(`Unexpected indentation at line ${line.lineNo}: ${line.text}`);
    }
    if (line.text !== "-" && !line.text.startsWith("- ")) break;

    const rest = line.text === "-" ? "" : line.text.slice(2).trimStart();
    if (!rest) {
      const [val, nextIdx] = parseBlock(lines, i + 1, seqIndent + 1);
      arr.push(val);
      i = nextIdx;
      continue;
    }

    const colonIdx = findKeyColon(rest);
    if (colonIdx >= 0) {
      const itemIndent = seqIndent + 2;
      const obj = {};
      const key = parseKey(rest.slice(0, colonIdx));
      const valRaw = rest.slice(colonIdx + 1).trim();
      if (valRaw) {
        obj[key] = parseScalar(valRaw);
        i++;
      } else {
        const [nested, nextIdx] = parseBlock(lines, i + 1, itemIndent + 1);
        obj[key] = nested;
        i = nextIdx;
      }
      if (i < lines.length && lines[i].indent >= itemIndent) {
        const [more, nextIdx] = parseMap(lines, i, lines[i].indent);
        Object.assign(obj, more);
        i = nextIdx;
      }
      arr.push(obj);
    } else {
      arr.push(parseScalar(rest));
      i++;
    }
  }
  return [arr, i];
}

function parseMap(lines, startIdx, mapIndent) {
  const obj = {};
  let i = startIdx;
  while (i < lines.length) {
    const line = lines[i];
    if (line.indent < mapIndent) break;
    if (line.indent > mapIndent) {
      throw new Error(`Unexpected indentation at line ${line.lineNo}: ${line.text}`);
    }
    if (line.text === "-" || line.text.startsWith("- ")) break;

    const colonIdx = findKeyColon(line.text);
    if (colonIdx < 0) {
      throw new Error(`Expected key: value at line ${line.lineNo}: ${line.text}`);
    }
    const key = parseKey(line.text.slice(0, colonIdx));
    const valRaw = line.text.slice(colonIdx + 1).trim();
    if (valRaw) {
      obj[key] = parseScalar(valRaw);
      i++;
    } else if (i + 1 < lines.length && lines[i + 1].indent > mapIndent) {
      const [nested, nextIdx] = parseBlock(lines, i + 1, mapIndent + 1);
      obj[key] = nested;
      i = nextIdx;
    } else {
      obj[key] = null;
      i++;
    }
  }
  return [obj, i];
}

export function parseYaml(input) {
  const lines = tokenize(input);
  if (lines.length === 0) return {};
  const [result] = parseBlock(lines, 0, lines[0].indent);
  return result;
}
