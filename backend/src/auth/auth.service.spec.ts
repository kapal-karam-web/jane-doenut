import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { UserRole } from "../generated/prisma/enums";
import { PrismaService } from "../prisma/prisma.service";
import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";
import { PasswordService } from "./password.service";

const TEST_SECRET = "test-only-secret-that-is-long-enough-to-pass-validation";
const TEST_PASSWORD = "correct test password";

describe("AuthService", () => {
  const passwordService = new PasswordService();
  let storedPasswordHash: string;
  let authService: AuthService;
  let findUnique: ReturnType<typeof vi.fn>;
  let signAsync: ReturnType<typeof vi.fn>;

  beforeAll(async () => {
    storedPasswordHash = await passwordService.hash(TEST_PASSWORD);
  });

  beforeEach(async () => {
    const user = {
      id: "admin-id",
      name: "Jane Admin",
      email: "admin@example.com",
      passwordHash: storedPasswordHash,
      role: UserRole.ADMIN,
      isActive: true,
    };

    findUnique = vi.fn().mockResolvedValue(user);
    signAsync = vi.fn().mockResolvedValue("signed.jwt.token");
    const testingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: { user: { findUnique } } },
        { provide: JwtService, useValue: { signAsync } },
        {
          provide: ConfigService,
          useValue: new ConfigService({ JWT_SECRET: TEST_SECRET, JWT_EXPIRES_IN: "15m" }),
        },
        { provide: PasswordService, useValue: passwordService },
      ],
    }).compile();

    authService = testingModule.get(AuthService);
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("authenticates a valid active admin and returns only safe identity fields", async () => {
    const result = await authService.login({
      email: "admin@example.com",
      password: TEST_PASSWORD,
    } satisfies LoginDto);

    expect(result).toEqual({
      accessToken: "signed.jwt.token",
      expiresIn: 900,
      user: {
        id: "admin-id",
        name: "Jane Admin",
        email: "admin@example.com",
        role: UserRole.ADMIN,
      },
    });
    expect(result.user).not.toHaveProperty("passwordHash");
    expect(signAsync).toHaveBeenCalledWith({ sub: "admin-id" });
  });

  it("rejects a wrong password with a generic unauthorized response", async () => {
    await expect(
      authService.login({ email: "admin@example.com", password: "wrong password" }),
    ).rejects.toMatchObject({
      status: 401,
      response: { message: "Invalid email or password." },
    });
  });

  it("rejects an unknown email without skipping password verification", async () => {
    findUnique.mockResolvedValueOnce(null);

    await expect(
      authService.login({ email: "missing@example.com", password: TEST_PASSWORD }),
    ).rejects.toMatchObject({ status: 401 });
  });

  it("rejects an inactive account even when its password is correct", async () => {
    findUnique.mockResolvedValueOnce({
      id: "inactive-id",
      name: "Inactive Admin",
      email: "admin@example.com",
      passwordHash: storedPasswordHash,
      role: UserRole.ADMIN,
      isActive: false,
    });

    await expect(
      authService.login({ email: "admin@example.com", password: TEST_PASSWORD }),
    ).rejects.toMatchObject({
      status: 401,
      response: {
        message: "Akun Anda telah dinonaktifkan. Hubungi SuperAdmin untuk bantuan.",
      },
    });
  });

  it("does not reveal inactive account status when the password is wrong", async () => {
    findUnique.mockResolvedValueOnce({
      id: "inactive-id",
      name: "Inactive Admin",
      email: "admin@example.com",
      passwordHash: storedPasswordHash,
      role: UserRole.ADMIN,
      isActive: false,
    });

    await expect(
      authService.login({ email: "admin@example.com", password: "wrong password" }),
    ).rejects.toMatchObject({
      status: 401,
      response: { message: "Invalid email or password." },
    });
  });

  it("hashes passwords with Argon2id and can verify the stored hash", async () => {
    const hash = await passwordService.hash(TEST_PASSWORD);

    expect(hash).not.toBe(TEST_PASSWORD);
    expect(hash).toMatch(/^\$argon2id\$/);
    await expect(passwordService.verify(hash, TEST_PASSWORD)).resolves.toBe(true);
    await expect(passwordService.verify(hash, "incorrect password")).resolves.toBe(false);
  });
});
