// The finished site on this computer, as visitors get it: pages open in milliseconds.
//   pnpm site            builds only when something changed since last time, then serves it
//   pnpm site --as-is    serves the last build without checking
// `pnpm dev` is for changing code: it builds each page at the moment someone opens it.
//
// It has its own address (not 3000), because a finished build installs a service worker that
// would otherwise stay in the browser and get between it and the dev server.
//
// A new build is made next to the one being served and replaces it only when it is complete,
// so a mistake in the code never leaves you without a site to open.
import { spawn, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { connect } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));

const port = process.env.PORT ?? "3200";
const served = ".next-site";
const workshop = ".next-site-build";
const tsconfig = "tsconfig.site.json";
const env = {
  ...process.env,
  NEXT_PUBLIC_SITE_URL: `http://localhost:${port}`,
  // The same view as `pnpm dev`: sample rates, and portals without an account.
  SHOW_PLACEHOLDER_CONTENT: "true",
  ENABLE_DEV_UI: "true",
  PORTAL_DEV_PREVIEW: "true",
};

// One at a time: two builds would write over each other in the same folder.
const lock = join("node_modules", ".cache", "jms-site.pid");
if (isRunning(lock) || (await portTaken())) {
  console.log(`Already building or running in another window. When it is ready: http://localhost:${port}`);
  process.exit(0);
}
fs.mkdirSync(join("node_modules", ".cache"), { recursive: true });
fs.writeFileSync(lock, String(process.pid));
process.on("exit", () => fs.rmSync(lock, { force: true }));

const id = join(served, "BUILD_ID");
const ready = () => fs.existsSync(id);
if (ready() && (process.argv.includes("--as-is") || newestSource() < fs.statSync(id).mtimeMs)) {
  console.log("Nothing to build.");
} else if (!build()) {
  if (!ready()) process.exit(1);
  console.log("\nThe new version could not be built (see above). Opening the last good one instead.");
}

console.log(`\n  Open http://localhost:${port}\n`);
const server = spawn(process.execPath, [bin("next", "dist", "bin", "next"), "start", "-p", port], {
  env: { ...env, NEXT_BUILD_DIR: served },
  stdio: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 0));

function build() {
  const started = Date.now();
  // Next checks the code only after the long part. Checking first reports a mistake in a minute.
  console.log("Checking the code...");
  // Left from the last build, and about pages as they were then.
  for (const old of ["app", "validator.ts"]) fs.rmSync(join(workshop, "types", old), { recursive: true, force: true });
  if (!run([bin("typescript", "bin", "tsc"), "--noEmit", "-p", tsconfig])) return false;

  console.log("Building the site. This takes a few minutes, and only after a change.");
  // The build also writes two files outside its own folder: the service worker, which must go
  // with the build being served, and the types that `pnpm dev` and `pnpm typecheck` use.
  const putWorkerBack = keep(join("public", "sw.js"));
  const putTypesBack = keep("next-env.d.ts");
  const built = run([bin("next", "dist", "bin", "next"), "build", "--no-lint"], {
    NEXT_BUILD_DIR: workshop,
    NEXT_TSCONFIG: tsconfig,
  });
  putTypesBack();
  if (!built) {
    putWorkerBack();
    return false;
  }
  const fresh = `${served}-new`;
  fs.rmSync(fresh, { recursive: true, force: true });
  fs.cpSync(workshop, fresh, {
    recursive: true,
    mode: fs.constants.COPYFILE_FICLONE,
    filter: (path) => path !== join(workshop, "cache"),
  });
  fs.rmSync(served, { recursive: true, force: true });
  fs.renameSync(fresh, served);
  // Something edited during the build is not in it: the next run has to build again.
  fs.utimesSync(id, started / 1000, started / 1000);
  return true;
}

function run(args, extra = {}) {
  return spawnSync(process.execPath, args, { env: { ...env, ...extra }, stdio: "inherit" }).status === 0;
}

/** A window that was forced to close can leave its server running. */
function portTaken() {
  return new Promise((done) => {
    const socket = connect(Number(port), "localhost");
    socket.on("connect", () => (socket.destroy(), done(true))).on("error", () => done(false));
  });
}

/** Remembers a file, and returns how to put it back. */
function keep(file) {
  const before = fs.existsSync(file) ? fs.readFileSync(file) : null;
  return () => before && fs.writeFileSync(file, before);
}

function bin(...path) {
  return join("node_modules", ...path);
}

function isRunning(file) {
  if (!fs.existsSync(file)) return false;
  try {
    process.kill(Number(fs.readFileSync(file, "utf8")), 0); // 0 only asks whether it is there
    return true;
  } catch {
    return false; // Left behind by a window that was closed.
  }
}

/** When anything the site is made of last changed. */
function newestSource() {
  const parts = ["src", "public", "next.config.ts", "package.json", "postcss.config.mjs", ".env", ".env.local"];
  return Math.max(...parts.map(newest));
}

function newest(path) {
  if (!fs.existsSync(path)) return 0;
  const info = fs.statSync(path);
  if (!info.isDirectory()) return info.mtimeMs;
  // The build writes these itself.
  const made = (name) => path === "public" && /^(sw\.js|swe-worker-.*)$/.test(name);
  const inside = fs.readdirSync(path).filter((name) => !made(name));
  // A folder's own time changes when a file in it is added or removed, but in `public` the
  // build does that too.
  return Math.max(path === "public" ? 0 : info.mtimeMs, ...inside.map((name) => newest(join(path, name))));
}
