import { spawn } from "node:child_process";
import { getLanguage, LANGUAGE_KEYS, type LanguageKey } from "./languages";

/**
 * Code execution layer.
 *
 * Priority (highest to lowest):
 *   1. JDoodle  — set JDOODLE_CLIENT_ID + JDOODLE_CLIENT_SECRET
 *                  (default — supports every language Bountixx ships)
 *   2. Judge0   — set JUDGE0_URL (+ JUDGE0_KEY for RapidAPI)
 *   3. Piston   — set PISTON_URL to your self-hosted execute endpoint
 *   4. Built-in JavaScript runner in a locked-down child process, JS only
 */

export interface RunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export function codeExecutionEnabled(language?: string): boolean {
  if (process.env.JDOODLE_CLIENT_ID && process.env.JDOODLE_CLIENT_SECRET) return true;
  if (process.env.JUDGE0_URL || process.env.PISTON_URL) return true;
  return language === "javascript" || !language;
}

/** Languages this deployment can judge, so an arena is never opened in one it can't. */
export function runnableLanguages(): LanguageKey[] {
  return LANGUAGE_KEYS.filter((key) => codeExecutionEnabled(key));
}

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
const unb64 = (s: string | null | undefined) =>
  s ? Buffer.from(s, "base64").toString("utf8") : "";

const LOCAL_TIMEOUT_MS = 5_000;
const LOCAL_MAX_OUTPUT = 256 * 1024;

/**
 * Runs inside the child process below. The player's program only ever sees
 * objects created inside its own context, and only one string comes back out.
 */
const SANDBOX = String.raw`
const vm = require("node:vm");
const { source, stdin, timeout } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
const context = vm.createContext(Object.create(null), {
  codeGeneration: { strings: false, wasm: false }, microtaskMode: "afterEvaluate",
});
const run = (code, name) => new vm.Script(code, { filename: name }).runInContext(context, { timeout });
run("(" + function (stdin) {
  const out = [], err = [], timers = [];
  const text = (v) => typeof v === "string" ? v : v && typeof v === "object" ? JSON.stringify(v) ?? String(v) : String(v);
  const line = (sink) => (...args) => { sink.push(args.map(text).join(" ") + "\n"); };
  const fs = {
    readFileSync: () => stdin,
    readFile: (...args) => { args[args.length - 1](null, stdin); },
  };
  globalThis.console = { log: line(out), info: line(out), warn: line(err), error: line(err) };
  globalThis.require = (id) => {
    if (id === "fs" || id === "node:fs") return fs;
    throw new Error("Module not allowed: " + id);
  };
  globalThis.process = {
    argv: [], env: {}, stdin: { read: () => stdin },
    stdout: { write: (s) => { out.push(String(s)); return true; } },
  };
  let next = 1;
  globalThis.setTimeout = (fn, delay = 0, ...args) => { timers.push({ id: next, at: Number(delay) || 0, fn, args }); return next++; };
  globalThis.clearTimeout = (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); };
  Object.defineProperty(globalThis, "__step", { value: () => {
    if (!timers.length) return false;
    let first = 0;
    timers.forEach((t, i) => { if (t.at < timers[first].at) first = i; });
    const [timer] = timers.splice(first, 1);
    timer.fn(...timer.args);
    return true;
  } });
  Object.defineProperty(globalThis, "__result", { value: () => out.join("") + "\u0000" + err.join("") });
} + ")(" + JSON.stringify(stdin) + ")", "setup.js");
let failure = "";
const deadline = Date.now() + timeout;
try {
  run(source, "main.js");
  while (run("__step()", "timers.js") === true) if (Date.now() > deadline) throw new Error("Script execution timed out.");
} catch (error) {
  try { failure = String(error && error.message || error); } catch { failure = "The program failed."; }
}
const [stdout, stderr] = String(run("__result()", "result.js")).split("\u0000");
process.stdout.write(JSON.stringify({ stdout, stderr, failure }));
`;

/**
 * Built-in JS runner, no external service required.
 *
 * node:vm alone is not a security boundary, so the player's code never runs in
 * the server process: it gets a separate Node process with no environment
 * variables (so no secrets), no file system, no child processes, a memory limit
 * and a hard kill. Use JDoodle, Judge0 or Piston for a public deployment: this
 * process still shares the server's network and CPU.
 */
export function runJavaScriptLocally(source: string, stdin: string): Promise<RunResult> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ["--permission", "--max-old-space-size=64", "-e", SANDBOX], {
      env: { NODE_ENV: "production" }, stdio: ["pipe", "pipe", "ignore"], timeout: LOCAL_TIMEOUT_MS + 2_000, killSignal: "SIGKILL",
    });
    let raw = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      raw += chunk;
      if (raw.length > LOCAL_MAX_OUTPUT) child.kill("SIGKILL");
    });
    child.stdin.on("error", () => undefined);
    child.on("error", () => resolve({ ok: false, stdout: "", stderr: "The code runner could not start.", timedOut: false }));
    child.on("close", () => {
      try {
        const result = JSON.parse(raw) as { stdout: string; stderr: string; failure: string };
        const timedOut = /timed out/i.test(result.failure);
        const stderr = (result.failure || result.stderr).trim();
        resolve({ ok: !stderr, stdout: result.stdout.trim(), stderr, timedOut });
      } catch {
        resolve({ ok: false, stdout: "", stderr: "The program used too much time, memory or output.", timedOut: true });
      }
    });
    child.stdin.end(JSON.stringify({ source, stdin, timeout: LOCAL_TIMEOUT_MS }));
  });
}

/** Detect compile / runtime failure heuristically from JDoodle's combined output. */
function isJDoodleError(output: string): boolean {
  const lower = output.toLowerCase();
  return (
    lower.includes("error:") ||
    lower.includes("traceback") ||
    lower.includes("exception in thread") ||
    lower.includes("segmentation fault") ||
    lower.includes("compilation failed") ||
    lower.includes("syntaxerror") ||
    lower.includes("panic:") ||
    lower.includes("undefined reference") ||
    lower.includes("cannot find symbol")
  );
}

async function runWithJDoodle(
  langKey: string,
  source: string,
  stdin: string,
): Promise<RunResult> {
  const clientId = process.env.JDOODLE_CLIENT_ID!;
  const clientSecret = process.env.JDOODLE_CLIENT_SECRET!;
  const endpoint =
    process.env.JDOODLE_URL?.replace(/\/$/, "") ||
    "https://api.jdoodle.com/v1/execute";
  const spec = getLanguage(langKey);

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      clientId,
      clientSecret,
      script: source,
      stdin,
      language: spec.jdoodle.language,
      versionIndex: spec.jdoodle.versionIndex,
      compileOnly: false,
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    // Surface common auth issues with a friendlier message
    if (res.status === 401 || res.status === 403) {
      throw new Error(
        `JDoodle auth failed (HTTP ${res.status}). Check JDOODLE_CLIENT_ID and JDOODLE_CLIENT_SECRET.`,
      );
    }
    throw new Error(`JDoodle HTTP ${res.status}: ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    output?: string;
    statusCode?: number;
    memory?: string | number;
    cpuTime?: string | number;
    error?: string;
  };

  if (data.error) {
    return {
      ok: false,
      stdout: "",
      stderr: data.error,
      timedOut: data.error.toLowerCase().includes("timeout"),
    };
  }

  const output = (data.output ?? "").replace(/\r\n/g, "\n");
  const failed = isJDoodleError(output);

  return {
    ok: !failed,
    stdout: failed ? "" : output,
    stderr: failed ? output : "",
    timedOut: output.toLowerCase().includes("time limit exceeded"),
  };
}

async function runWithJudge0(
  langKey: string,
  source: string,
  stdin: string
): Promise<RunResult> {
  const base = process.env.JUDGE0_URL!.replace(/\/$/, "");
  const key = process.env.JUDGE0_KEY ?? "";
  const isRapid = base.includes("rapidapi.com");

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (isRapid) {
    headers["X-RapidAPI-Key"] = key;
    headers["X-RapidAPI-Host"] = new URL(base).host;
  } else if (key) {
    headers["X-Auth-Token"] = key;
  }

  const res = await fetch(`${base}/submissions?base64_encoded=true&wait=true`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      language_id: getLanguage(langKey).judge0Id,
      source_code: b64(source),
      stdin: b64(stdin),
      cpu_time_limit: 5,
      memory_limit: 128000,
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Judge0 HTTP ${res.status}: ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    stdout?: string;
    stderr?: string;
    compile_output?: string;
    message?: string;
    status?: { id: number; description?: string };
  };

  const statusId = data.status?.id ?? 0;
  const stderr =
    unb64(data.stderr) ||
    unb64(data.compile_output) ||
    unb64(data.message) ||
    (statusId && statusId !== 3 ? data.status?.description ?? "" : "");

  return {
    ok: statusId === 3,
    stdout: unb64(data.stdout),
    stderr,
    timedOut: statusId === 5,
  };
}

async function runWithPiston(
  langKey: string,
  source: string,
  stdin: string
): Promise<RunResult> {
  const url = process.env.PISTON_URL!;
  const spec = getLanguage(langKey);

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      language: spec.piston,
      version: "*",
      files: [{ name: `main.${spec.ext}`, content: source }],
      stdin,
      run_timeout: 5000,
      compile_timeout: 10000,
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Piston HTTP ${res.status}: ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    run?: { stdout?: string; stderr?: string; code?: number };
    compile?: { stderr?: string; code?: number };
  };

  const compileErr = data.compile?.stderr?.trim();
  return {
    ok: (data.run?.code ?? 1) === 0 && !compileErr,
    stdout: data.run?.stdout ?? "",
    stderr: compileErr || data.run?.stderr || "",
    timedOut: false,
  };
}

export async function runCode(opts: {
  language: string;
  source: string;
  stdin: string;
}): Promise<RunResult> {
  const lang = opts.language;

  if (process.env.JDOODLE_CLIENT_ID && process.env.JDOODLE_CLIENT_SECRET) {
    return runWithJDoodle(lang, opts.source, opts.stdin);
  }
  if (process.env.JUDGE0_URL) {
    return runWithJudge0(lang, opts.source, opts.stdin);
  }
  if (process.env.PISTON_URL) {
    return runWithPiston(lang, opts.source, opts.stdin);
  }
  if (lang === "javascript") {
    return runJavaScriptLocally(opts.source, opts.stdin);
  }

  throw new Error(
    `Code execution for ${lang} requires JDOODLE_CLIENT_ID + JDOODLE_CLIENT_SECRET (preferred), or JUDGE0_URL / PISTON_URL. JavaScript works without configuration.`,
  );
}
