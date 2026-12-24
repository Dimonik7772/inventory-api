export interface Config {
  port: number;
  mongodbUri: string;
  isProduction: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const mongodbUri = env.MONGODB_URI;
  if (!mongodbUri) {
    throw new Error('MONGODB_URI is required');
  }

  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error('PORT must be an integer between 0 and 65535');
  }

  return { port, mongodbUri, isProduction: env.NODE_ENV === 'production' };
}
