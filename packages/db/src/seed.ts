import { sql } from "drizzle-orm";
import { getDb } from "./client.ts";
import { category, subscriptionPlan } from "./schema.ts";

const categoryNames = [
    "سینه",
    "پشت",
    "سرشانه",
    "جلو بازو",
    "پشت بازو",
    "چهارسر ران",
    "همسترینگ",
    "باسن",
    "ابداکتور ران",
    "اداکتور ران",
    "ساق پا",
    "شکم",
    "پهلو",
    "فیله کمر",
    "ساعد",
];

const subscriptionPlans = [
    { duration: "trial" as const, price: 0 },
    { duration: "one_month" as const, price: 970_000 },
    { duration: "three_months" as const, price: 2_760_000 },
    { duration: "one_year" as const, price: 10_200_000 },
];

const db = getDb();
const now = Date.now();

// Newest timestamp first so `getCategories` (ORDER BY created_at DESC) keeps this order.
await db
    .insert(category)
    .values(categoryNames.map((name, index) => ({ name, createdAt: new Date(now - index * 1000) })))
    .onConflictDoNothing({ target: category.name });

await db
    .insert(subscriptionPlan)
    .values(subscriptionPlans)
    .onConflictDoUpdate({
        target: subscriptionPlan.duration,
        set: {
            price: sql`excluded.price`,
            isActive: sql`excluded.is_active`,
            updatedAt: new Date(),
        },
    });

console.log(`Seeded ${categoryNames.length} categories.`);
console.log(`Seeded ${subscriptionPlans.length} subscription plans.`);
process.exit(0);
