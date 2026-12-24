import { createApp } from './app.ts';
import { loadConfig } from './config/config.ts';
import { connectDatabase } from './db/database.ts';

try {
  const { port, mongodbUri, isProduction } = loadConfig(process.env);
  await connectDatabase(mongodbUri);

  createApp({ isProduction }).listen(port, (error) => {
    if (error) {
      console.error(`Failed to start the server: ${error.message}`);
      process.exit(1);
    }
    console.log(`Server is listening on port ${port}`);
  });
} catch (error) {
  console.error(`Failed to start the server: ${(error as Error).message}`);
  process.exit(1);
}
