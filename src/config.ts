import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type AppConfig = {
  httpPort: number;
  simconnect: {
    host: string;
    port: number;
  };
};

export type LoadedConfig = {
  config: AppConfig;
  /** Basename of the file that was loaded (for logs). */
  source: string;
};

const projectRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const userConfigPath = path.join(projectRoot, 'config.json');
const defaultConfigPath = path.join(projectRoot, 'config.default.json');

function resolveConfigPath(): string {
  if (process.env.CONFIG_PATH) {
    const configPath = process.env.CONFIG_PATH;
    if (!fs.existsSync(configPath)) {
      throw new Error(`Missing ${configPath} (CONFIG_PATH).`);
    }
    return configPath;
  }
  if (fs.existsSync(userConfigPath)) return userConfigPath;
  if (fs.existsSync(defaultConfigPath)) return defaultConfigPath;
  throw new Error(
    `Missing config.json and ${defaultConfigPath}. Add config.default.json to the project or create config.json.`,
  );
}

/** Load config: config.json if present, else config.default.json (override path with CONFIG_PATH). */
export function loadConfig(): LoadedConfig {
  const configPath = resolveConfigPath();
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
    httpPort?: number;
    simconnect?: { host?: string; port?: number };
  };

  const host = raw.simconnect?.host;
  const port = raw.simconnect?.port;
  const httpPort = raw.httpPort;

  if (!host || typeof port !== 'number' || typeof httpPort !== 'number') {
    throw new Error(
      `${configPath} must include httpPort and simconnect.host / simconnect.port`,
    );
  }

  return {
    config: { httpPort, simconnect: { host, port } },
    source: path.basename(configPath),
  };
}