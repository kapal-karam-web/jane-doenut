import "dotenv/config";

import * as argon2 from "argon2";
import { isEmail } from "class-validator";
import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../generated/prisma/client";
import { UserRole } from "../generated/prisma/enums";

class ProvisioningError extends Error {}

async function provisionSuperAdmin() {
  if (process.env.ALLOW_SUPERADMIN_PROVISIONING !== "true") {
    throw new ProvisioningError("Set ALLOW_SUPERADMIN_PROVISIONING=true to run this manual command.");
  }

  const name = process.env.SUPERADMIN_NAME?.trim();
  const email = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPERADMIN_PASSWORD;
  const connectionString = process.env.DIRECT_URL;

  if (!name || !email || !password || !connectionString) {
    throw new ProvisioningError("Required provisioning environment values are missing.");
  }
  if (!isEmail(email)) {
    throw new ProvisioningError("SUPERADMIN_EMAIL must be a valid email address.");
  }
  if (password.length < 12) {
    throw new ProvisioningError("The initial SuperAdmin password must contain at least 12 characters.");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    await prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(92172026, 1)`;

      const existingSuperAdmin = await transaction.user.findFirst({
        where: { role: UserRole.SUPERADMIN },
        select: { id: true },
      });
      if (existingSuperAdmin) {
        throw new ProvisioningError("A SuperAdmin already exists. Provisioning stopped.");
      }

      const existingEmail = await transaction.user.findUnique({
        where: { email },
        select: { id: true },
      });
      if (existingEmail) {
        throw new ProvisioningError("An account already uses SUPERADMIN_EMAIL. Provisioning stopped.");
      }

      await transaction.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: UserRole.SUPERADMIN,
          isActive: true,
        },
        select: { id: true },
      });
    });

    console.info(`SuperAdmin account provisioned for ${email}.`);
  } finally {
    await prisma.$disconnect();
  }
}

provisionSuperAdmin().catch((error: unknown) => {
  const message = error instanceof ProvisioningError
    ? error.message
    : "A database or runtime error occurred. Detailed diagnostics were omitted to protect credentials.";
  console.error("SuperAdmin provisioning failed:", message);
  process.exitCode = 1;
});
