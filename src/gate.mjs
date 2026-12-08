import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

/** Match simple glob patterns like "core/**", "*.md", or exact paths. */
function matchPattern(filePath, pattern) {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, "___GLOBSTAR___")
    .replace(/\*/g, "[^/]*")
    .replace(/___GLOBSTAR___/g, ".*");
  return new RegExp(`^${escaped}$`).test(filePath);
}

/** Verify a JSON file exists, parses cleanly, and has all required top-level keys. */
export function checkJsonFields(filePath, requiredFields = []) {
  if (!existsSync(filePath)) {
    return { name: "json_exists", passed: false, detail: `Missing artifact: ${filePath}` };
  }
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf8"));
    if (typeof parsed !== "object" || parsed === null) {
      return { name: "json_shape", passed: false, detail: `Artifact is not a JSON object: ${filePath}` };
    }
    const missing = requiredFields.filter(
      (k) => !(k in parsed) || parsed[k] === undefined || parsed[k] === null,
    );
    if (missing.length > 0) {
      return {
        name: "json_fields",
        passed: false,
        detail: `Missing required fields in ${filePath}: ${missing.join(", ")}`,
      };
    }
    return {
      name: "json_fields",
      passed: true,
      detail: `Valid JSON with required fields (${requiredFields.join(", ") || "none"})`,
    };
  } catch (err) {
    return { name: "json_parse", passed: false, detail: `Invalid JSON in ${filePath}: ${err?.message ?? err}` };
  }
}

/** Verify git changes stay inside allowed patterns and never touch protected paths. */
export function checkGitScope(allowed = [], protectedPaths = [], baseRef = "HEAD") {
  try {
    const raw = execFileSync("git", ["diff", "--name-only", baseRef], { encoding: "utf8" }).trim();
    const changed = raw ? raw.split("\n").map((s) => s.trim()).filter(Boolean) : [];
    const hitProtected = changed.filter((f) => protectedPaths.some((p) => matchPattern(f, p)));
    if (hitProtected.length > 0) {
      return { name: "git_scope", passed: false, detail: `Touched protected paths: ${hitProtected.join(", ")}` };
    }
    if (allowed.length > 0) {
      const outOfScope = changed.filter((f) => !allowed.some((p) => matchPattern(f, p)));
      if (outOfScope.length > 0) {
        return {
          name: "git_scope",
          passed: false,
          detail: `Touched files outside allowed scope: ${outOfScope.join(", ")}`,
        };
      }
    }
    return { name: "git_scope", passed: true, detail: `All ${changed.length} changed file(s) within scope` };
  } catch (err) {
    return { name: "git_scope", passed: false, detail: `Git scope check failed: ${err?.message ?? err}` };
  }
}

/** Run a deterministic CLI command and verify its exit code is in expectedExitCodes. */
export function checkCommand(name, cmd, args, expectedExitCodes = [0]) {
  try {
    execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const passed = expectedExitCodes.includes(0);
    return { name, passed, detail: `${cmd} ${args.join(" ")} exited 0` };
  } catch (err) {
    const code = typeof err?.status === "number" ? err.status : 1;
    const passed = expectedExitCodes.includes(code);
    return {
      name,
      passed,
      detail: passed
        ? `${cmd} ${args.join(" ")} exited ${code} (expected)`
        : `${cmd} ${args.join(" ")} failed with exit ${code}: ${(err?.stderr || err?.message || "").toString().slice(0, 200)}`,
    };
  }
}

/** Combine multiple checks into one GateResult. */
export function combineGates(checks) {
  return { passed: checks.every((c) => c.passed), checks };
}
