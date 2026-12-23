/**
 * Starts the built server (dist/server.cjs) with a database in memory, for the checks that go through it.
 * It can't reach the live database, Square or any mailbox: see memoryServer.cjs. Run `npm run build` first.
 */
import assert from "assert";
import { fork } from "child_process";
import fs from "fs";
import { createRequire } from "module";
import os from "os";
import path from "path";

const PIN = "24681357";
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** `settings` are extra environment settings, such as a made-up Square token to switch card payments on. */
export async function startStudioServer(port: number, settings: Record<string, string> = {}) {
  const root = process.cwd();
  const base = `http://127.0.0.1:${port}`;
  // An empty folder of its own: no settings for the live database in it, and the server's own copy goes here.
  const room = fs.mkdtempSync(path.join(os.tmpdir(), "studio-server-"));
  const server = fork(path.join(root, "dist/server.cjs"), [], {
    cwd: room,
    execArgv: ["--require", createRequire(import.meta.url).resolve("tsx/cjs"), "--require", path.join(root, "scripts/memoryServer.cjs")],
    env: { PATH: process.env.PATH, NODE_ENV: "production", PORT: String(port), ADMIN_PIN: PIN, GOOGLE_CLOUD_PROJECT: "checks", METADATA_SERVER_DETECTION: "none", ...settings },
    silent: true
  });
  let log = "";
  server.stdout?.on("data", (chunk) => { log += chunk; });
  server.stderr?.on("data", (chunk) => { log += chunk; });

  /** Fills, breaks or looks into the server's database: see scripts/memoryServer.cjs. */
  let asked = 0;
  const tell = (message: Record<string, unknown>) =>
    new Promise<any>((resolve) => {
      const id = ++asked;
      const hear = (reply: any) => {
        if (reply?.id !== id) return;
        server.off("message", hear);
        resolve(reply.answer);
      };
      server.on("message", hear);
      server.send({ id, ...message });
    });

  let token = "";
  const ask = async (method: string, at: string, body?: unknown) => {
    const reply = await fetch(`${base}${at}`, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    return { status: reply.status, body: (await reply.json().catch(() => ({}))) as any };
  };

  const stop = () => {
    server.kill();
    fs.rmSync(room, { recursive: true, force: true });
  };

  try {
    for (let tries = 0; !(await fetch(`${base}/api/health`).then((reply) => reply.ok, () => false)); tries++) {
      assert.ok(tries < 120, "the server did not start");
      await wait(250);
    }
    token = (await ask("POST", "/api/admin/login", { pin: PIN })).body.token;
    assert.ok(token, "signed in to the test server");
  } catch (error) {
    stop();
    throw new Error(`${error}\n${log.slice(-1500)}`);
  }

  return {
    base,
    ask,
    tell,
    /** What is saved under a path such as "materials/navy". */
    saved: (at: string) => tell({ saved: at }),
    /** Every path of a collection that holds something. */
    paths: async (collection: string): Promise<string[]> => (await tell({ paths: true })).filter((at: string) => at.startsWith(`${collection}/`)),
    /** The end of what the server wrote down, to show when a check fails. */
    log: () => log.slice(-1500),
    stop
  };
}
