import assert from "node:assert/strict";
import test from "node:test";
import { runJavaScriptLocally as run, runnableLanguages } from "./codeRunner";

process.env.PRETEND_SECRET = "do-not-leak";

test("runs ordinary contest programs", async () => {
  const sum = 'const [a, b] = require("fs").readFileSync(0, "utf8").split(" ").map(Number); console.log(a + b);';
  assert.deepEqual(await run(sum, "2 3"), { ok: true, stdout: "5", stderr: "", timedOut: false });
  assert.equal((await run('process.stdout.write("a"); process.stdout.write("b\\n"); console.log("c")', "")).stdout, "ab\nc");
});

test("waits for promises and timers", async () => {
  const program = 'setTimeout(() => console.log("late"), 50); setTimeout(() => console.log("soon"), 1); (async () => { await null; console.log("first"); })();';
  assert.equal((await run(program, "")).stdout, "first\nsoon\nlate");
});

test("reports errors and endless loops", async () => {
  const failed = await run('throw new Error("boom")', "");
  assert.equal(failed.ok, false);
  assert.match(failed.stderr, /boom/);
  const endless = await run("while (true) {}", "");
  assert.equal(endless.ok, false);
  assert.equal(endless.timedOut, true);
});

test("player code cannot reach the server's secrets, files or processes", async () => {
  const escapes = [
    'console.log(setTimeout.constructor("return process.env.PRETEND_SECRET")())',
    'console.log(this.constructor.constructor("return process")().env.PRETEND_SECRET)',
    'console.log(process.env.PRETEND_SECRET)',
    'console.log(require("child_process").execSync("env").toString())',
    'try { null.x } catch (e) { console.log(e.constructor.constructor("return process.env.PRETEND_SECRET")()) }',
    'function f(){ f() } try { f() } catch (e) { console.log(e.constructor.constructor("return process.mainModule.require(\'fs\').readFileSync(\'/etc/passwd\',\'utf8\')")()) }',
  ];
  for (const source of escapes) {
    const result = await run(source, "");
    assert.doesNotMatch(result.stdout + result.stderr, /do-not-leak|root:/, source);
  }
});

test("one program cannot exhaust the server's memory", async () => {
  const result = await run('const a = []; while (true) a.push(new Array(1e6).fill("x"));', "");
  assert.equal(result.ok, false);
});

test("only offers languages this deployment can judge", () => {
  const keys = ["JDOODLE_CLIENT_ID", "JDOODLE_CLIENT_SECRET", "JUDGE0_URL", "PISTON_URL"];
  for (const key of keys) delete process.env[key];
  assert.deepEqual(runnableLanguages(), ["javascript"]);
  process.env.PISTON_URL = "https://piston.invalid";
  assert.ok(runnableLanguages().includes("python"));
  delete process.env.PISTON_URL;
});
