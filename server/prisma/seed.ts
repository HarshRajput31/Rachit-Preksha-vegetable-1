/**
 * Prisma seed script (Requirement 10.3).
 *
 * Populates the initial vegetable catalog (mirroring the former frontend mock
 * data) and at least one Admin user with a bcrypt-hashed password.
 *
 * Idempotent: re-running performs upserts keyed by stable ids / unique email,
 * so it is safe to run repeatedly against the same database.
 *
 * Uses a local PrismaClient (rather than the app singleton) so the script only
 * requires DATABASE_URL — not the full application environment.
 *
 * Run with: bun run prisma:seed  (or  tsx prisma/seed.ts)
 */
import { PrismaClient, type Category, type Freshness } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

const BCRYPT_COST = 10;

type SeedVegetable = {
  id: string;
  name: string;
  emoji: string;
  pricePerKg: number; // INR per kg
  stockKg: number;
  category: Category;
  freshness: Freshness;
};

// Eight catalog vegetables mirroring the former mock data, with INR pricing.
const vegetables: SeedVegetable[] = [
  { id: "veg_tomato", name: "Tomato", emoji: "🍅", pricePerKg: 28, stockKg: 540, category: "FRUITS", freshness: "FRESH" },
  { id: "veg_onion", name: "Onion", emoji: "🧅", pricePerKg: 32, stockKg: 320, category: "ROOT", freshness: "FRESH" },
  { id: "veg_spinach", name: "Spinach", emoji: "🥬", pricePerKg: 45, stockKg: 80, category: "LEAFY", freshness: "PREMIUM" },
  { id: "veg_carrot", name: "Carrot", emoji: "🥕", pricePerKg: 40, stockKg: 210, category: "ROOT", freshness: "PREMIUM" },
  { id: "veg_broccoli", name: "Broccoli", emoji: "🥦", pricePerKg: 90, stockKg: 60, category: "LEAFY", freshness: "PREMIUM" },
  { id: "veg_potato", name: "Potato", emoji: "🥔", pricePerKg: 25, stockKg: 720, category: "ROOT", freshness: "DAILY" },
  { id: "veg_lettuce", name: "Lettuce", emoji: "🥬", pricePerKg: 60, stockKg: 0, category: "LEAFY", freshness: "PREMIUM" },
  { id: "veg_bell_pepper", name: "Bell Pepper", emoji: "🫑", pricePerKg: 110, stockKg: 140, category: "FRUITS", freshness: "PREMIUM" },
];

async function seedVegetables(): Promise<void> {
  for (const veg of vegetables) {
    await prisma.vegetable.upsert({
      where: { id: veg.id },
      update: {
        name: veg.name,
        emoji: veg.emoji,
        pricePerKg: veg.pricePerKg,
        stockKg: veg.stockKg,
        category: veg.category,
        freshness: veg.freshness,
      },
      create: {
        id: veg.id,
        name: veg.name,
        emoji: veg.emoji,
        pricePerKg: veg.pricePerKg,
        stockKg: veg.stockKg,
        category: veg.category,
        freshness: veg.freshness,
      },
    });
  }
  console.log(`Seeded ${vegetables.length} vegetables.`);
}

async function seedAdmin(): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@freshveg.local";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345";
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  await prisma.user.upsert({
    where: { email },
    update: {
      role: "ADMIN",
      fullName: "FreshVeg Admin",
      phone: "+910000000000",
    },
    create: {
      email,
      passwordHash,
      role: "ADMIN",
      fullName: "FreshVeg Admin",
      phone: "+910000000000",
    },
  });
  console.log(`Seeded admin user: ${email}`);
}

async function main(): Promise<void> {
  await seedVegetables();
  await seedAdmin();
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error("Seed failed:", error);
    await prisma.$disconnect();
    process.exit(1);
  });
