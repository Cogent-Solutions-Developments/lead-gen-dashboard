import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const next = fileURLToPath(import.meta.resolve("next/dist/bin/next"));
const args = process.argv.slice(2);
const bundlerSelected = args.some((arg) => ["--webpack", "--turbopack", "--turbo"].includes(arg));
const bundler = process.platform === "win32" && !bundlerSelected ? ["--webpack"] : [];

const result = spawnSync(process.execPath, [next, "dev", ...bundler, ...args], { stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
