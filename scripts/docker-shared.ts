import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
export const composeArgs = [
  "compose",
  "--env-file",
  path.join(root, ".env.docker.local"),
];
export async function run(
  command: string,
  args: string[],
  options: {
    env?: NodeJS.ProcessEnv;
    capture?: boolean;
    quiet?: boolean;
    input?: string;
  } = {},
) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      env: { ...process.env, ...options.env },
      windowsHide: true,
      stdio: [
        options.input === undefined ? "ignore" : "pipe",
        options.quiet ? "ignore" : options.capture ? "pipe" : "inherit",
        options.quiet ? "ignore" : "pipe",
      ],
    });
    let output = "";
    let error = "";
    child.stdout?.on("data", (data) => {
      output += String(data);
    });
    child.stderr?.on("data", (data) => {
      error += String(data);
      if (!options.capture) process.stderr.write(data);
    });
    child.once("error", reject);
    child.once("close", (code) =>
      code === 0
        ? resolve(output.trim())
        : reject(
            new Error(
              `${path.basename(command)} encerrou com código ${code}. ${options.capture ? "Consulte o diagnóstico sem expor credenciais." : error.slice(-600)}`,
            ),
          ),
    );
    if (options.input !== undefined) {
      child.stdin!.on("error", () => {});
      child.stdin!.end(options.input);
    }
  });
}
export const compose = (
  args: string[],
  options: Parameters<typeof run>[2] = {},
) => run("docker", [...composeArgs, ...args], options);
