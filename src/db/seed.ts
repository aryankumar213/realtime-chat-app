import { getDb } from "./index";

async function main() {
  await getDb();
  console.log("Relay AI PostgreSQL schema and seed data initialized.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Relay AI seed failed:", err);
  process.exit(1);
});
