import "reflect-metadata";

import { INestApplication, ValidationPipe } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../src/auth/auth.constants";
import { AuthModule } from "../src/auth/auth.module";
import { PasswordService } from "../src/auth/password.service";
import { UserRole, PaymentMethod, PaymentStatus, OrderStatus, ShippingStatus } from "../src/generated/prisma/enums";
import { Prisma } from "../src/generated/prisma/client";
import { OrdersModule } from "../src/orders/orders.module";
import { PaymentsModule } from "../src/payments/payments.module";
import { PrismaService } from "../src/prisma/prisma.service";

const TEST_SECRET = "orders-integration-secret-at-least-thirty-two-characters";

describe("Orders and payment HTTP integration", () => {
  let app: INestApplication;
  let baseUrl: string;
  let jwtService: JwtService;
  let orderRows: Array<Record<string, any>>;
  let paymentRows: Array<Record<string, any>>;
  let productRows: Array<Record<string, any>>;

  beforeAll(async () => {
    process.env.JWT_SECRET = TEST_SECRET;
    process.env.JWT_EXPIRES_IN = "15m";
    process.env.NODE_ENV = "test";
    orderRows = [];
    paymentRows = [];
    productRows = [
      { id: "product-1", name: "Jane Original", price: new Prisma.Decimal("15.25"), isAvailable: true },
    ];

    const tx = {
      product: {
        findMany: async ({ where }: { where: { id: { in: string[] }; isAvailable: boolean } }) =>
          productRows.filter(
            (product) => where.id.in.includes(product.id) && product.isAvailable === where.isAvailable,
          ),
      },
      order: {
        create: async ({ data }: { data: Record<string, any> }) => {
          const createdOrder = {
            id: `order-${orderRows.length + 1}`,
            ...data,
            createdAt: new Date("2026-12-29T10:00:00.000Z"),
            items: data.items.create.map((item: Record<string, any>, index: number) => ({
              id: `item-${index + 1}`,
              ...item,
            })),
            payment: {
              id: `payment-${orderRows.length + 1}`,
              ...data.payment.create,
              paidAt: null,
              createdAt: new Date("2026-12-29T10:00:00.000Z"),
              updatedAt: new Date("2026-12-29T10:00:00.000Z"),
            },
            statusHistory: [
              {
                id: `history-${orderRows.length + 1}`,
                ...data.statusHistory.create,
                createdAt: new Date("2026-12-29T10:00:00.000Z"),
              },
            ],
          };
          orderRows.push(createdOrder);
          paymentRows.push(createdOrder.payment);
          return createdOrder;
        },
        findUnique: async ({ where }: { where: { id: string } }) =>
          orderRows.find((order) => order.id === where.id) ?? null,
        update: async ({ where, data }: { where: { id: string }; data: Record<string, any> }) => {
          const order = orderRows.find((row) => row.id === where.id);
          if (!order) return null;
          const history = data.statusHistory?.create;
          Object.assign(order, {
            status: data.status ?? order.status,
            shippingStatus: data.shippingStatus ?? order.shippingStatus,
          });
          if (history) {
            order.statusHistory.push({
              id: `history-${order.statusHistory.length + 1}`,
              ...history,
              createdAt: new Date("2026-12-29T11:00:00.000Z"),
            });
          }
          return order;
        },
        findMany: async ({
          where,
          skip,
          take,
        }: {
          where: { status?: OrderStatus; shippingStatus?: ShippingStatus };
          skip: number;
          take: number;
        }) =>
          orderRows
            .filter(
              (order) =>
                (!where.status || order.status === where.status) &&
                (!where.shippingStatus || order.shippingStatus === where.shippingStatus),
            )
            .slice(skip, skip + take)
            .map((order) => ({
              id: order.id,
              orderNumber: order.orderNumber,
              customerName: order.customerName,
              customerPhone: order.customerPhone,
              status: order.status,
              shippingStatus: order.shippingStatus,
              total: order.total,
              createdAt: order.createdAt,
              payment: { method: order.payment.method, status: order.payment.status },
              _count: { items: order.items.length },
            })),
        count: async ({ where }: { where: { status?: OrderStatus; shippingStatus?: ShippingStatus } }) =>
          orderRows.filter(
            (order) =>
              (!where.status || order.status === where.status) &&
              (!where.shippingStatus || order.shippingStatus === where.shippingStatus),
          ).length,
      },
      payment: {
        findUnique: async ({ where }: { where: { id: string } }) =>
          paymentRows.find((payment) => payment.id === where.id) ?? null,
        updateMany: async ({
          where,
          data,
        }: {
          where: { id: string; status: PaymentStatus };
          data: { status: PaymentStatus; paidAt: Date | null };
        }) => {
          const payment = paymentRows.find(
            (row) => row.id === where.id && row.status === where.status,
          );
          if (!payment) return { count: 0 };
          Object.assign(payment, data);
          return { count: 1 };
        },
      },
    };

    const passwordService = new PasswordService();
    const adminPasswordHash = await passwordService.hash("integration admin password");
    const prismaMock = {
      user: {
        findUnique: async ({ where }: { where: { id?: string; email?: string } }) => {
          if (where.id === "admin-id" || where.email === "admin@example.com") {
            return {
              id: "admin-id",
              name: "Jane Admin",
              email: "admin@example.com",
              passwordHash: adminPasswordHash,
              role: UserRole.ADMIN,
              isActive: true,
            };
          }
          return null;
        },
      },
      $transaction: async (work: (transaction: typeof tx) => Promise<unknown>) => work(tx),
      order: tx.order,
      payment: tx.payment,
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        AuthModule,
        OrdersModule,
        PaymentsModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.listen(0);
    const address = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}/api`;
    jwtService = moduleRef.get(JwtService);
  });

  afterAll(async () => {
    await app?.close();
    delete process.env.JWT_SECRET;
    delete process.env.JWT_EXPIRES_IN;
    delete process.env.NODE_ENV;
  });

  async function getCsrf() {
    const response = await fetch(`${baseUrl}/auth/csrf`);
    const result = (await response.json()) as { csrfToken: string };
    const cookie = response.headers
      .getSetCookie()
      .find((value) => value.startsWith(`${CSRF_COOKIE_NAME}=`))
      ?.split(";")[0];
    if (!cookie) throw new Error("CSRF cookie not set in integration test.");
    return { token: result.csrfToken, cookie };
  }

  async function getAdminCookie() {
    const token = await jwtService.signAsync({ sub: "admin-id" });
    return `${AUTH_COOKIE_NAME}=${token}`;
  }

  it("accepts public checkout, uses database prices, and returns pending simulation state", async () => {
    const csrf = await getCsrf();
    const response = await fetch(`${baseUrl}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: csrf.cookie,
        [CSRF_HEADER_NAME]: csrf.token,
      },
      body: JSON.stringify({
        customerName: "Jane Doe",
        customerPhone: "08123456789",
        paymentMethod: PaymentMethod.QRIS_SIMULATION,
        items: [{ productId: "product-1", quantity: 2 }],
      }),
    });
    const result = await response.json();

    expect(response.status, JSON.stringify(result)).toBe(201);
    expect(result.total).toBe("30.50");
    expect(result.items[0]).toMatchObject({
      productName: "Jane Original",
      unitPrice: "15.25",
      quantity: 2,
    });
    expect(result.status).toBe(OrderStatus.PENDING);
    expect(result.shippingStatus).toBe(ShippingStatus.PENDING);
    expect(result.payment.status).toBe(PaymentStatus.PENDING);
    expect(result).not.toHaveProperty("accessTokenHash");

    const detail = await fetch(`${baseUrl}/orders/${result.id}`, {
      headers: { "X-Order-Access-Token": result.accessToken },
    });
    expect(detail.status).toBe(200);
  });

  it("requires admin role for list and permits it to update order and simulated payment independently", async () => {
    const unauthorized = await fetch(`${baseUrl}/orders`);
    expect(unauthorized.status).toBe(401);

    const adminCookie = await getAdminCookie();
    const list = await fetch(`${baseUrl}/orders?page=1&pageSize=10&status=PENDING`, {
      headers: { Cookie: adminCookie },
    });
    expect(list.status).toBe(200);
    expect((await list.json()).total).toBeGreaterThan(0);

    const order = orderRows[0];
    const csrf = await getCsrf();
    const updated = await fetch(`${baseUrl}/orders/${order.id}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: `${adminCookie}; ${csrf.cookie}`,
        [CSRF_HEADER_NAME]: csrf.token,
      },
      body: JSON.stringify({
        status: OrderStatus.CONFIRMED,
        shippingStatus: ShippingStatus.PREPARING,
        note: "Confirmed in integration test",
      }),
    });
    expect(updated.status).toBe(200);
    expect((await updated.json()).statusHistory).toHaveLength(2);

    const payment = order.payment;
    const paymentCsrf = await getCsrf();
    const paymentUpdate = await fetch(`${baseUrl}/payments/${payment.id}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: `${adminCookie}; ${paymentCsrf.cookie}`,
        [CSRF_HEADER_NAME]: paymentCsrf.token,
      },
      body: JSON.stringify({ status: PaymentStatus.PAID }),
    });
    expect(paymentUpdate.status).toBe(200);
    expect((await paymentUpdate.json()).status).toBe(PaymentStatus.PAID);
  });

  it("rejects forged checkout price fields and invalid status transitions", async () => {
    const csrf = await getCsrf();
    const missingCsrf = await fetch(`${baseUrl}/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName: "Jane Doe",
        customerPhone: "08123456789",
        paymentMethod: PaymentMethod.OFFLINE_COD,
        items: [{ productId: "product-1", quantity: 1 }],
      }),
    });
    expect(missingCsrf.status).toBe(403);

    const invalidCheckout = await fetch(`${baseUrl}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: csrf.cookie,
        [CSRF_HEADER_NAME]: csrf.token,
      },
      body: JSON.stringify({
        customerName: "Jane Doe",
        customerPhone: "08123456789",
        paymentMethod: PaymentMethod.OFFLINE_COD,
        total: 0,
        items: [{ productId: "product-1", quantity: 1, unitPrice: 0 }],
      }),
    });
    expect(invalidCheckout.status).toBe(400);

    const order = orderRows[0];
    const adminCookie = await getAdminCookie();
    const updateCsrf = await getCsrf();
    const invalidTransition = await fetch(`${baseUrl}/orders/${order.id}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: `${adminCookie}; ${updateCsrf.cookie}`,
        [CSRF_HEADER_NAME]: updateCsrf.token,
      },
      body: JSON.stringify({ status: OrderStatus.PENDING }),
    });
    expect(invalidTransition.status).toBe(409);
  });
});
