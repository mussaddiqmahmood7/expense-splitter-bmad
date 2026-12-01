import { seed, SEED_USERS } from "./seed.ts";
import { db } from "./client.ts";

await seed();
console.log(`Seeded ${SEED_USERS.length} users: ${SEED_USERS.map((u) => u.name).join(", ")}`);
console.log(`DEV_USER_ID=${SEED_USERS[0].id} (${SEED_USERS[0].name})`);
await db.$client.end();
