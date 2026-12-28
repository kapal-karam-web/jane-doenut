import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";

async function seed() {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("Demo seeding is allowed only when NODE_ENV is development.");
  }

  if (process.env.ENABLE_DEMO_SEED !== "true") {
    console.info("No seed data written. Set ENABLE_DEMO_SEED=true to opt in.");
    return;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required when demo seeding is enabled.");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const categories = ["Donat", "Donat Mochi", "Donat Eclair", "Bomboloni"];
    for (const name of categories) {
      await prisma.category.upsert({
        where: { slug: name.toLowerCase().replaceAll(" ", "-") },
        update: {},
        create: {
          name,
          slug: name.toLowerCase().replaceAll(" ", "-"),
          description: "Contoh kategori untuk lingkungan pengembangan.",
        },
      });
    }

    console.info(`Seeded ${categories.length} demo categories.`);
  } finally {
    await prisma.$disconnect();
  }
}

seed().catch((error: unknown) => {
  console.error("Demo seed failed:", error);
  process.exitCode = 1;
});
