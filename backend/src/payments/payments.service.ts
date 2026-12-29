import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";

import { Prisma } from "../generated/prisma/client";
import { PaymentStatus } from "../generated/prisma/enums";
import { PrismaService } from "../prisma/prisma.service";

const paymentTransitions: Record<PaymentStatus, PaymentStatus[]> = {
  [PaymentStatus.PENDING]: [
    PaymentStatus.PAID,
    PaymentStatus.FAILED,
    PaymentStatus.CANCELLED,
  ],
  [PaymentStatus.PAID]: [PaymentStatus.REFUNDED],
  [PaymentStatus.FAILED]: [],
  [PaymentStatus.CANCELLED]: [],
  [PaymentStatus.REFUNDED]: [],
};

@Injectable()
export class PaymentsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getById(id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      select: {
        id: true,
        orderId: true,
        method: true,
        status: true,
        amount: true,
        referenceNote: true,
        paidAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!payment) {
      throw new NotFoundException("Payment not found.");
    }

    return { ...payment, amount: payment.amount.toFixed(2) };
  }

  async updateStatus(id: string, status: PaymentStatus) {
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const current = await transaction.payment.findUnique({ where: { id } });
          if (!current) {
            throw new NotFoundException("Payment not found.");
          }
          if (current.status !== status && !paymentTransitions[current.status].includes(status)) {
            throw new ConflictException(
              `Payment status cannot move from ${current.status} to ${status}.`,
            );
          }
          if (current.status === status) {
            return this.getPaymentFromTransaction(transaction, id);
          }

          const result = await transaction.payment.updateMany({
            where: { id, status: current.status },
            data: {
              status,
              paidAt: status === PaymentStatus.PAID ? new Date() : current.paidAt,
            },
          });
          if (result.count !== 1) {
            throw new ConflictException("Payment status changed concurrently. Refresh and retry.");
          }

          return this.getPaymentFromTransaction(transaction, id);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2034"
      ) {
        throw new ConflictException("Payment status changed concurrently. Refresh and retry.");
      }
      throw error;
    }
  }

  private async getPaymentFromTransaction(
    transaction: Prisma.TransactionClient,
    id: string,
  ) {
    const payment = await transaction.payment.findUnique({
      where: { id },
      select: {
        id: true,
        orderId: true,
        method: true,
        status: true,
        amount: true,
        referenceNote: true,
        paidAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!payment) {
      throw new NotFoundException("Payment not found.");
    }

    return { ...payment, amount: payment.amount.toFixed(2) };
  }
}
