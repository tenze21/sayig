/* eslint-disable no-console */
import { createApp } from "./app";
import env from "./config/env";
import { sequelize, syncDatabase, testConnection } from "./config/database";

async function main(): Promise<void> {
  await testConnection();
  await syncDatabase();

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Sayig server listening on http://localhost:${env.PORT}`);
  });
}

main().catch(async (error) => {
  console.error("Failed to start server:", error);
  await sequelize.close();
  process.exit(1);
});
