import path from "path";

const envPath = path.resolve(process.cwd(), ".env");
try {
  if (typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envPath);
  }
} catch {
  // .env может отсутствовать в CI, где переменные уже переданы через environment
}
