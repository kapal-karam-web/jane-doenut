import "reflect-metadata";

import { Controller, Get, INestApplication, UseGuards, ValidationPipe } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { Roles } from "../src/common/decorators/roles.decorator";
import { JwtAuthGuard } from "../src/common/guards/jwt-auth.guard";
import { RolesGuard } from "../src/common/guards/roles.guard";
import { UserRole } from "../src/generated/prisma/enums";
import { AuthModule } from "../src/auth/auth.module";
import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../src/auth/auth.constants";
import { PasswordService } from "../src/auth/password.service";
import { PrismaService } from "../src/prisma/prisma.service";
import { UsersModule } from "../src/users/users.module";
import { OrdersModule } from "../src/orders/orders.module";
import { DashboardModule } from "../src/dashboard/dashboard.module";

const TEST_SECRET = "integration-test-secret-that-is-at-least-thirty-two-characters";

@Controller("authorization-test")
class AuthorizationTestController {
  @Get("admin")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPERADMIN)
  getAdminResource() {
    return { access: "admin" };
  }

  @Get("superadmin")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPERADMIN)
  getSuperAdminResource() {
    return { access: "superadmin" };
  }
}

describe("Auth HTTP integration", () => {
  let app: INestApplication;
  let baseUrl: string;
  let prismaUsers: Array<{
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    isActive: boolean;
  }>;
  let jwtService: JwtService;
  let usersQueryTake: number | undefined;

  beforeAll(async () => {
    process.env.JWT_SECRET = TEST_SECRET;
    process.env.JWT_EXPIRES_IN = "15m";
    process.env.NODE_ENV = "test";

    const passwords = new PasswordService();
    prismaUsers = [
      {
        id: "admin-id",
        name: "Jane Admin",
        email: "admin@example.com",
        passwordHash: await passwords.hash("correct admin password"),
        role: UserRole.ADMIN,
        isActive: true,
      },
      {
        id: "superadmin-id",
        name: "Jane SuperAdmin",
        email: "superadmin@example.com",
        passwordHash: await passwords.hash("correct superadmin password"),
        role: UserRole.SUPERADMIN,
        isActive: true,
      },
      {
        id: "inactive-id",
        name: "Inactive Admin",
        email: "inactive@example.com",
        passwordHash: await passwords.hash("correct inactive password"),
        role: UserRole.ADMIN,
        isActive: false,
      },
    ];

    const prismaMock = {
      user: {
        findUnique: async ({ where }: { where: { id?: string; email?: string } }) =>
          prismaUsers.find((user) =>
            where.id ? user.id === where.id : user.email === where.email,
          ) ?? null,
        findMany: async ({ take }: { take: number }) => {
          usersQueryTake = take;
          return prismaUsers.map((user) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
          createdAt: new Date("2026-12-29T10:00:00.000Z"),
          updatedAt: new Date("2026-12-29T10:00:00.000Z"),
          }));
        },
        count: async () => prismaUsers.length,
        create: async () => null,
        update: async () => null,
      },
      order: {
        findMany: async () => [],
        count: async () => 0,
      },
    };

    const testingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        AuthModule,
        UsersModule,
        OrdersModule,
        DashboardModule,
      ],
      controllers: [AuthorizationTestController],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = testingModule.createNestApplication();
    app.setGlobalPrefix("api");
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    const swaggerDocument = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle("Test API").setVersion("1").build(),
    );
    SwaggerModule.setup("api/docs", app, swaggerDocument);
    await app.listen(0);

    const address = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}/api`;
    jwtService = testingModule.get(JwtService);
  });

  afterAll(async () => {
    await app?.close();
    delete process.env.JWT_SECRET;
    delete process.env.JWT_EXPIRES_IN;
    delete process.env.NODE_ENV;
  });

  async function getCsrf() {
    const response = await fetch(`${baseUrl}/auth/csrf`);
    const { csrfToken } = (await response.json()) as { csrfToken: string };
    const cookie = response.headers
      .getSetCookie()
      .find((header) => header.startsWith(`${CSRF_COOKIE_NAME}=`))
      ?.split(";")[0];

    if (!cookie) {
      throw new Error("CSRF cookie was not set by the test application.");
    }

    return { csrfToken, cookie };
  }

  async function login(email: string, password: string) {
    const csrf = await getCsrf();
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: csrf.cookie,
        [CSRF_HEADER_NAME]: csrf.csrfToken,
      },
      body: JSON.stringify({ email, password }),
    });

    const authCookie = response.headers
      .getSetCookie()
      .find((header) => header.startsWith(`${AUTH_COOKIE_NAME}=`))
      ?.split(";")[0];

    return { response, authCookie };
  }

  it("logs in, sets an HttpOnly JWT cookie, and returns no token or password hash in JSON", async () => {
    const { response, authCookie } = await login("ADMIN@example.com", "correct admin password");
    const body = await response.json();
    const authSetCookie = response.headers
      .getSetCookie()
      .find((header) => header.startsWith(`${AUTH_COOKIE_NAME}=`));

    expect(response.status, JSON.stringify(body)).toBe(200);
    expect(body.user).toEqual({
      id: "admin-id",
      name: "Jane Admin",
      email: "admin@example.com",
      role: UserRole.ADMIN,
    });
    expect(body).not.toHaveProperty("accessToken");
    expect(body.user).not.toHaveProperty("passwordHash");
    expect(authCookie).toMatch(new RegExp(`^${AUTH_COOKIE_NAME}=.+`));
    expect(authSetCookie).toContain("HttpOnly");
  });

  it("generates the Swagger document with a string CSRF token response", () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle("Test API").setVersion("1").build(),
    );

    expect(document.components?.schemas?.CsrfResponseDto).toMatchObject({
      properties: {
        csrfToken: { type: "string" },
      },
    });
  });

  it("serves Swagger UI and its JSON document under the global /api prefix", async () => {
    const swaggerUi = await fetch(`${baseUrl}/docs`);
    const swaggerJson = await fetch(`${baseUrl}/docs-json`);
    const oldSwaggerPath = await fetch(baseUrl.replace(/\/api$/, "") + "/docs");

    expect(swaggerUi.status).toBe(200);
    expect(await swaggerUi.text()).toContain("swagger-ui");
    expect(swaggerJson.status).toBe(200);
    expect((await swaggerJson.json()).openapi).toBe("3.0.0");
    expect(oldSwaggerPath.status).toBe(404);
  });

  it("rejects a wrong password, unknown email, and inactive account with 401", async () => {
    for (const [email, password] of [
      ["admin@example.com", "wrong password"],
      ["missing@example.com", "some password"],
    ]) {
      const { response } = await login(email, password);
      expect(response.status).toBe(401);
      await response.body?.cancel();
    }

    const wrongInactivePassword = await login("inactive@example.com", "wrong password");
    expect(wrongInactivePassword.response.status).toBe(401);
    await expect(wrongInactivePassword.response.json()).resolves.toMatchObject({
      message: "Invalid email or password.",
    });

    const disabledAccount = await login("inactive@example.com", "correct inactive password");
    expect(disabledAccount.response.status).toBe(401);
    await expect(disabledAccount.response.json()).resolves.toMatchObject({
      message: "Akun Anda telah dinonaktifkan. Hubungi SuperAdmin untuk bantuan.",
    });
  });

  it("rejects login requests without a valid CSRF token", async () => {
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@example.com", password: "correct admin password" }),
    });

    expect(response.status).toBe(403);
  });

  it("validates login DTO input and rejects unknown properties", async () => {
    const csrf = await getCsrf();
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: csrf.cookie,
        [CSRF_HEADER_NAME]: csrf.csrfToken,
      },
      body: JSON.stringify({
        email: "not-an-email",
        password: "password",
        role: "SUPERADMIN",
      }),
    });

    expect(response.status).toBe(400);
  });

  it("requires a valid, unexpired JWT for /me and protected routes", async () => {
    const withoutCookie = await fetch(`${baseUrl}/auth/me`);
    expect(withoutCookie.status).toBe(401);

    const invalid = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=invalid.token.value` },
    });
    expect(invalid.status).toBe(401);

    const expiredToken = await jwtService.signAsync(
      { sub: "admin-id" },
      { expiresIn: -1 },
    );
    const expired = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${expiredToken}` },
    });
    expect(expired.status).toBe(401);

    const { response: loginResponse, authCookie } = await login(
      "admin@example.com",
      "correct admin password",
    );
    expect(loginResponse.status).toBe(200);

    const currentUser = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: authCookie! },
    });
    expect(currentUser.status).toBe(200);
    await expect(currentUser.json()).resolves.toEqual({
      user: {
        id: "admin-id",
        name: "Jane Admin",
        email: "admin@example.com",
        role: UserRole.ADMIN,
      },
    });
  });

  it("allows Admin routes for both roles and restricts SuperAdmin routes", async () => {
    for (const [email, password] of [
      ["admin@example.com", "correct admin password"],
      ["superadmin@example.com", "correct superadmin password"],
    ]) {
      const { response: loginResponse, authCookie } = await login(email, password);
      expect(loginResponse.status).toBe(200);

      const adminRoute = await fetch(`${baseUrl}/authorization-test/admin`, {
        headers: { Cookie: authCookie! },
      });
      expect(adminRoute.status).toBe(200);

      const ordersRoute = await fetch(`${baseUrl}/orders`, {
        headers: { Cookie: authCookie! },
      });
      expect(ordersRoute.status).toBe(200);

      const dashboardRoute = await fetch(`${baseUrl}/dashboard/summary`, {
        headers: { Cookie: authCookie! },
      });
      expect(dashboardRoute.status).toBe(200);
    }

    const { authCookie } = await login("admin@example.com", "correct admin password");
    const forbidden = await fetch(`${baseUrl}/authorization-test/superadmin`, {
      headers: { Cookie: authCookie! },
    });
    expect(forbidden.status).toBe(403);

    const { authCookie: superAdminCookie } = await login(
      "superadmin@example.com",
      "correct superadmin password",
    );
    const superAdminRoute = await fetch(`${baseUrl}/authorization-test/superadmin`, {
      headers: { Cookie: superAdminCookie! },
    });
    expect(superAdminRoute.status).toBe(200);

    const adminUsersRoute = await fetch(`${baseUrl}/users`, {
      headers: { Cookie: authCookie! },
    });
    expect(adminUsersRoute.status).toBe(403);

    const superAdminUsersRoute = await fetch(`${baseUrl}/users?page=1&pageSize=2`, {
      headers: { Cookie: superAdminCookie! },
    });
    expect(superAdminUsersRoute.status).toBe(200);
    expect(usersQueryTake).toBe(2);

    const invalidUsersQuery = await fetch(`${baseUrl}/users?pageSize=101`, {
      headers: { Cookie: superAdminCookie! },
    });
    expect(invalidUsersQuery.status).toBe(400);
  });

  it("clears the browser authentication cookie on logout without claiming JWT revocation", async () => {
    const { response: loginResponse, authCookie } = await login(
      "admin@example.com",
      "correct admin password",
    );
    expect(loginResponse.status).toBe(200);

    const csrf = await getCsrf();
    const logoutResponse = await fetch(`${baseUrl}/auth/logout`, {
      method: "POST",
      headers: {
        Cookie: `${authCookie}; ${csrf.cookie}`,
        [CSRF_HEADER_NAME]: csrf.csrfToken,
      },
    });

    expect(logoutResponse.status).toBe(204);
    expect(logoutResponse.headers.getSetCookie().some((header) =>
      header.startsWith(`${AUTH_COOKIE_NAME}=`) && header.includes("Expires="),
    )).toBe(true);

    const previouslyIssuedToken = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: authCookie! },
    });
    expect(previouslyIssuedToken.status).toBe(200);
  });
});
