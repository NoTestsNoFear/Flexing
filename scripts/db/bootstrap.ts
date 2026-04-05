import { runMigrations } from "./migrate";
import { runSeed } from "./seed";

async function bootstrap() {
  await runMigrations();
  await runSeed();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  bootstrap().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
