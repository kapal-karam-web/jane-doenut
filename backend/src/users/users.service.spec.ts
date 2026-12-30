import { ConflictException, NotFoundException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { validate } from "class-validator";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthUser } from "../auth/auth.types";
import { PasswordService } from "../auth/password.service";
import { UserRole } from "../generated/prisma/enums";
import { PrismaService } from "../prisma/prisma.service";
import { UsersService } from "./users.service";
import { CreateAdminDto } from "./dto/create-admin.dto";

describe("UsersService", () => {
  const superAdmin: AuthUser = {
    id: "super-id",
    name: "Super Admin",
    email: "super@example.com",
    role: UserRole.SUPERADMIN,
  };
  let service: UsersService;
  let prismaMock: any;
  let passwordMock: { hash: ReturnType<typeof vi.fn>; verify: ReturnType<typeof vi.fn> };
  let transactionMock: any;

  beforeEach(async () => {
    passwordMock = {
      hash: vi.fn(async (password: string) => `$argon2id$hash:${password}`),
      verify: vi.fn(async () => true),
    };
    transactionMock = {
      user: {
        findUnique: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
      },
    };
    prismaMock = {
      user: {
        findMany: vi.fn(async () => [
          {
            id: "admin-id",
            name: "Jane Admin",
            email: "admin@example.com",
            role: UserRole.ADMIN,
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ]),
        count: vi.fn(async () => 1),
        findUnique: vi.fn(),
        create: vi.fn(),
      },
      $transaction: vi.fn(async (work: (tx: typeof transactionMock) => Promise<unknown>) => work(transactionMock)),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: PasswordService, useValue: passwordMock },
      ],
    }).compile();
    service = moduleRef.get(UsersService);
  });

  it("shows a readable password validation message instead of the regular expression", async () => {
    const errors = await validate(Object.assign(new CreateAdminDto(), {
      name: "Jane Admin",
      email: "jane@example.com",
      password: "weakpasswordonly",
    }));

    expect(errors[0].constraints?.matches).toBe(
      "Password harus memiliki minimal 12 karakter, huruf besar, huruf kecil, angka, dan simbol.",
    );
  });

  it("lists and searches admin accounts without password hash", async () => {
    const result = await service.list({
      page: 1,
      pageSize: 20,
      q: "Jane",
      role: UserRole.ADMIN,
      isActive: true,
    });

    expect(result.data).toHaveLength(1);
    expect(result.data[0]).not.toHaveProperty("passwordHash");
    expect(prismaMock.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.any(Array),
        }),
      }),
    );
  });

  it("creates an ADMIN with normalized email and Argon2id hash", async () => {
    prismaMock.user.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: "new-id",
      name: data.name,
      email: data.email,
      role: data.role,
      isActive: data.isActive,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    const result = await service.create({
      name: "  Jane Admin  ",
      email: "  Admin@Example.COM ",
      password: "Strong-Password123!",
    });

    expect(result.role).toBe(UserRole.ADMIN);
    expect(result).not.toHaveProperty("passwordHash");
    expect(prismaMock.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "admin@example.com",
          passwordHash: "$argon2id$hash:Strong-Password123!",
        }),
      }),
    );
  });

  it("maps duplicate email conflicts", async () => {
    prismaMock.user.create.mockRejectedValue({ code: "P2002" });

    await expect(
      service.create({
        name: "Jane",
        email: "duplicate@example.com",
        password: "Strong-Password123!",
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("prevents a SuperAdmin from deactivating or demoting itself", async () => {
    transactionMock.user.findUnique.mockResolvedValue({
      id: "super-id",
      name: "Super Admin",
      email: "super@example.com",
      role: UserRole.SUPERADMIN,
      isActive: true,
    });

    await expect(
      service.updateStatus("super-id", { isActive: false }, superAdmin),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.update("super-id", { role: UserRole.ADMIN }, superAdmin),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("does not deactivate the last active SuperAdmin", async () => {
    transactionMock.user.findUnique.mockResolvedValue({
      id: "another-super-id",
      name: "Another Super",
      email: "another@example.com",
      role: UserRole.SUPERADMIN,
      isActive: true,
    });
    transactionMock.user.count.mockResolvedValue(1);

    await expect(
      service.updateStatus("another-super-id", { isActive: false }, superAdmin),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("returns 404 for missing account detail", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    await expect(service.getById("missing-id")).rejects.toBeInstanceOf(NotFoundException);
  });
});
