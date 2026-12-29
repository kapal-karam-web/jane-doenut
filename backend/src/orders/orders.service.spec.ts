import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthUser } from "../auth/auth.types";
import { Prisma } from "../generated/prisma/client";
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ShippingStatus,
  UserRole,
} from "../generated/prisma/enums";
import { PrismaService } from "../prisma/prisma.service";
import { CheckoutDto } from "./dto/checkout.dto";
import { OrdersService } from "./orders.service";

describe("OrdersService", () => {
  const productRows = [
    { id: "product-a", name: "Original Donut", price: new Prisma.Decimal("12.50") },
    { id: "product-b", name: "Chocolate Donut", price: new Prisma.Decimal("0.99") },
  ];
  const admin: AuthUser = {
    id: "admin-id",
    name: "Admin",
    email: "admin@example.com",
    role: UserRole.ADMIN,
  };
  let service: OrdersService;
  let transactionMock: {
    product: { findMany: ReturnType<typeof vi.fn> };
    order: {
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
  };
  let prismaMock: {
    $transaction: ReturnType<typeof vi.fn>;
    order: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
    };
  };
  let savedOrder: Record<string, any>;
  let stagedRows: string[];
  let committedRows: string[];
  let capturedOrderData: Record<string, any>;

  beforeEach(async () => {
    stagedRows = [];
    committedRows = [];
    savedOrder = {
      id: "order-id",
      orderNumber: "JD-20261229-1234567890ABCDEF",
      accessTokenHash: null,
      customerName: "Jane Doe",
      customerEmail: null,
      customerPhone: "08123456789",
      deliveryAddress: null,
      notes: null,
      subtotal: new Prisma.Decimal("27.97"),
      total: new Prisma.Decimal("27.97"),
      status: OrderStatus.PENDING,
      shippingStatus: ShippingStatus.PENDING,
      createdAt: new Date("2026-12-29T10:00:00.000Z"),
      items: [
        {
          id: "item-a",
          productId: "product-a",
          productName: "Original Donut",
          unitPrice: new Prisma.Decimal("12.50"),
          quantity: 2,
          lineTotal: new Prisma.Decimal("25.00"),
        },
        {
          id: "item-b",
          productId: "product-b",
          productName: "Chocolate Donut",
          unitPrice: new Prisma.Decimal("0.99"),
          quantity: 3,
          lineTotal: new Prisma.Decimal("2.97"),
        },
      ],
      payment: {
        id: "payment-id",
        method: PaymentMethod.QRIS_SIMULATION,
        status: PaymentStatus.PENDING,
        amount: new Prisma.Decimal("27.97"),
        paidAt: null,
      },
      statusHistory: [],
    };

    transactionMock = {
      product: {
        findMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) =>
          productRows.filter((product) => where.id.in.includes(product.id)),
        ),
      },
      order: {
        create: vi.fn(async ({ data }: { data: Record<string, any> }) => {
          capturedOrderData = data;
          savedOrder = {
            ...savedOrder,
            orderNumber: data.orderNumber,
            accessTokenHash: data.accessTokenHash,
            customerName: data.customerName,
            customerEmail: data.customerEmail,
            customerPhone: data.customerPhone,
            deliveryAddress: data.deliveryAddress,
            notes: data.notes,
            subtotal: data.subtotal,
            total: data.total,
            status: data.status,
            shippingStatus: data.shippingStatus,
            items: data.items.create.map((item: Record<string, any>, index: number) => ({
              id: `item-${index}`,
              ...item,
            })),
            payment: {
              id: "payment-id",
              ...data.payment.create,
              paidAt: null,
            },
            statusHistory: [
              {
                id: "history-id",
                ...data.statusHistory.create,
                createdAt: new Date(),
              },
            ],
          };
          stagedRows.push("order");
          return savedOrder;
        }),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
    };
    prismaMock = {
      $transaction: vi.fn(async (work: (tx: typeof transactionMock) => Promise<unknown>) => {
        const result = await work(transactionMock);
        committedRows = [...stagedRows];
        return result;
      }),
      order: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        count: vi.fn().mockResolvedValue(0),
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();
    service = moduleRef.get(OrdersService);
  });

  it("recalculates the exact total and creates pending order, shipping, and payment states", async () => {
    const result = await service.checkout({
      customerName: " Jane Doe ",
      customerPhone: " 08123456789 ",
      paymentMethod: PaymentMethod.QRIS_SIMULATION,
      items: [
        { productId: "product-a", quantity: 2 },
        { productId: "product-b", quantity: 3 },
      ],
    } satisfies CheckoutDto);

    expect(result.subtotal).toBe("27.97");
    expect(result.total).toBe("27.97");
    expect(result.status).toBe(OrderStatus.PENDING);
    expect(result.shippingStatus).toBe(ShippingStatus.PENDING);
    expect(result.payment).toMatchObject({
      method: PaymentMethod.QRIS_SIMULATION,
      status: PaymentStatus.PENDING,
      amount: "27.97",
    });
    expect(result.accessToken).toHaveLength(43);
    expect(result).not.toHaveProperty("accessTokenHash");
    expect(capturedOrderData.accessTokenHash).not.toBe(result.accessToken);
    expect(capturedOrderData.items.create).toEqual([
      expect.objectContaining({
        productName: "Original Donut",
        unitPrice: new Prisma.Decimal("12.50"),
        quantity: 2,
        lineTotal: new Prisma.Decimal("25.00"),
      }),
      expect.objectContaining({
        productName: "Chocolate Donut",
        unitPrice: new Prisma.Decimal("0.99"),
        quantity: 3,
        lineTotal: new Prisma.Decimal("2.97"),
      }),
    ]);
    expect(committedRows).toEqual(["order"]);
  });

  it("rejects duplicated product ids and unavailable products without creating an order", async () => {
    await expect(
      service.checkout({
        customerName: "Jane",
        customerPhone: "08123456789",
        paymentMethod: PaymentMethod.OFFLINE_COD,
        items: [
          { productId: "product-a", quantity: 1 },
          { productId: "product-a", quantity: 2 },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();

    transactionMock.product.findMany.mockResolvedValueOnce([]);
    await expect(
      service.checkout({
        customerName: "Jane",
        customerPhone: "08123456789",
        paymentMethod: PaymentMethod.OFFLINE_COD,
        items: [{ productId: "unavailable", quantity: 1 }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transactionMock.order.create).not.toHaveBeenCalled();
  });

  it("does not commit staged order changes when the atomic create fails", async () => {
    transactionMock.order.create.mockImplementationOnce(async () => {
      stagedRows.push("order");
      throw new Error("simulated nested payment write failure");
    });

    await expect(
      service.checkout({
        customerName: "Jane",
        customerPhone: "08123456789",
        paymentMethod: PaymentMethod.BANK_TRANSFER_SIMULATION,
        items: [{ productId: "product-a", quantity: 1 }],
      }),
    ).rejects.toThrow("simulated nested payment write failure");
    expect(stagedRows).toEqual(["order"]);
    expect(committedRows).toEqual([]);
  });

  it("retries a unique order-number collision with a fresh identifier", async () => {
    transactionMock.order.create.mockRejectedValueOnce({ code: "P2002" });

    await service.checkout({
      customerName: "Jane",
      customerPhone: "08123456789",
      paymentMethod: PaymentMethod.BANK_TRANSFER_SIMULATION,
      items: [{ productId: "product-a", quantity: 1 }],
    });

    expect(transactionMock.order.create).toHaveBeenCalledTimes(2);
    expect(transactionMock.order.create.mock.calls[0][0].data.orderNumber).not.toBe(
      transactionMock.order.create.mock.calls[1][0].data.orderNumber,
    );
    expect(committedRows).toEqual(["order"]);
  });

  it("allows customer order detail only with its token and never exposes the stored hash", async () => {
    const checkout = await service.checkout({
      customerName: "Jane",
      customerPhone: "08123456789",
      paymentMethod: PaymentMethod.OFFLINE_COD,
      items: [{ productId: "product-a", quantity: 1 }],
    });
    savedOrder.accessTokenHash = capturedOrderData.accessTokenHash;
    prismaMock.order.findUnique.mockResolvedValue(savedOrder);

    const detail = await service.getById("order-id", checkout.accessToken, null);
    expect(detail).not.toHaveProperty("accessTokenHash");
    await expect(service.getById("order-id", "invalid-token", null)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.getById("order-id", undefined, admin)).resolves.toMatchObject({
      id: "order-id",
    });
  });

  it("records valid order status transitions and rejects invalid ones", async () => {
    transactionMock.order.findUnique.mockResolvedValue({
      ...savedOrder,
      status: OrderStatus.PENDING,
      shippingStatus: ShippingStatus.PENDING,
    });
    transactionMock.order.update.mockImplementation(async ({ data }: { data: Record<string, any> }) => ({
      ...savedOrder,
      status: data.status,
      shippingStatus: data.shippingStatus ?? ShippingStatus.PENDING,
      statusHistory: [
        {
          id: "history-id",
          fromStatus: OrderStatus.PENDING,
          toStatus: data.status,
          note: data.statusHistory.create.note,
          createdAt: new Date(),
        },
      ],
    }));

    const result = await service.updateStatus(
      "order-id",
      { status: OrderStatus.CONFIRMED, note: "Verified by staff" },
      admin,
    );
    expect(result.status).toBe(OrderStatus.CONFIRMED);
    expect(result.statusHistory[0]).toMatchObject({
      fromStatus: OrderStatus.PENDING,
      toStatus: OrderStatus.CONFIRMED,
    });

    transactionMock.order.findUnique.mockResolvedValueOnce({
      ...savedOrder,
      status: OrderStatus.PREPARING,
    });
    await expect(
      service.updateStatus("order-id", { status: OrderStatus.PENDING }, admin),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
