import { ConflictException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Prisma } from "../generated/prisma/client";
import { PaymentMethod, PaymentStatus } from "../generated/prisma/enums";
import { PrismaService } from "../prisma/prisma.service";
import { PaymentsService } from "./payments.service";

describe("PaymentsService", () => {
  const pendingPayment = {
    id: "payment-id",
    orderId: "order-id",
    method: PaymentMethod.BANK_TRANSFER_SIMULATION,
    status: PaymentStatus.PENDING,
    amount: new Prisma.Decimal("42.50"),
    referenceNote: null,
    paidAt: null,
    createdAt: new Date("2026-12-29T10:00:00.000Z"),
    updatedAt: new Date("2026-12-29T10:00:00.000Z"),
  };
  let service: PaymentsService;
  let transactionMock: {
    payment: {
      findUnique: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
  };
  let prismaMock: {
    $transaction: ReturnType<typeof vi.fn>;
    payment: { findUnique: ReturnType<typeof vi.fn> };
  };

  beforeEach(async () => {
    transactionMock = {
      payment: {
        findUnique: vi.fn(),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    prismaMock = {
      $transaction: vi.fn(async (work: (tx: typeof transactionMock) => Promise<unknown>) =>
        work(transactionMock),
      ),
      payment: { findUnique: vi.fn() },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();
    service = moduleRef.get(PaymentsService);
  });

  it("keeps a simulated payment pending until an explicit admin status change", async () => {
    const paidPayment = {
      ...pendingPayment,
      status: PaymentStatus.PAID,
      paidAt: new Date("2026-12-29T11:00:00.000Z"),
    };
    transactionMock.payment.findUnique
      .mockResolvedValueOnce(pendingPayment)
      .mockResolvedValueOnce(paidPayment);

    const updated = await service.updateStatus("payment-id", PaymentStatus.PAID);

    expect(updated).toMatchObject({
      status: PaymentStatus.PAID,
      amount: "42.50",
      paidAt: paidPayment.paidAt,
    });
    expect(transactionMock.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "payment-id", status: PaymentStatus.PENDING },
        data: expect.objectContaining({ status: PaymentStatus.PAID }),
      }),
    );
  });

  it("rejects invalid payment transitions without writing an update", async () => {
    transactionMock.payment.findUnique.mockResolvedValue({
      ...pendingPayment,
      status: PaymentStatus.CANCELLED,
    });

    await expect(
      service.updateStatus("payment-id", PaymentStatus.PAID),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(transactionMock.payment.updateMany).not.toHaveBeenCalled();
  });
});
