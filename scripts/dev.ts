import { spawn } from "node:child_process";

const apps = ["api", "web"].map((name) => spawn("npm", ["run", "dev", "--workspace", `@keepsies/${name}`], { stdio: "inherit" }));
for (const app of apps) app.once("exit", () => apps.forEach((other) => other.kill()));
