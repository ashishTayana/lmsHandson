import { existsSync } from "fs";
import { resolve } from "path";
import { config as loadEnv } from "dotenv";

const candidatePaths = [
  resolve(process.cwd(), ".env"),
  resolve(process.cwd(), "../.env"),
  resolve(process.cwd(), "../../.env"),
  resolve(process.cwd(), "../../../.env"),
];

const loadedPaths = new Set<string>();

for (const envPath of candidatePaths) {
  if (existsSync(envPath) && !loadedPaths.has(envPath)) {
    loadEnv({ path: envPath });
    loadedPaths.add(envPath);
  }
}

if (loadedPaths.size === 0) {
  console.warn("⚠️  No .env file found in expected locations.");
} else {
  console.log(
    `✅ Loaded environment variables from: ${Array.from(loadedPaths).join(", ")}`
  );
}

