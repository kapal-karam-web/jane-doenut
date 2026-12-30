import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { AuthUser } from "../auth/auth.types";
import { Prisma } from "../generated/prisma/client";
import {
  OrderStatus,
  PaymentStatus,
  ShippingStatus,
  UserRole,
} from "../generated/prisma/enums";
import { PrismaService } from "../prisma/prisma.service";
import { CheckoutDto } from "./dto/checkout.dto";
import { ListOrdersQueryDto } from "./dto/list-orders-query.dto";
import { UpdateOrderStatusDto } from "./dto/update-order-status.dto";

const orderTransitions: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [OrderStatus.READY, OrderStatus.CANCELLED],
  [OrderStatus.READY]: [OrderStatus.COMPLETED],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELLED]: [],
};

const shippingTransitions: Record<ShippingStatus, ShippingStatus[]> = {
  [ShippingStatus.PENDING]: [ShippingStatus.PREPARING, ShippingStatus.CANCELLED],
  [ShippingStatus.PREPARING]: [ShippingStatus.READY, ShippingStatus.CANCELLED],
  [ShippingStatus.READY]: [
    ShippingStatus.OUT_FOR_DELIVERY,
    ShippingStatus.DELIVERED,
    ShippingStatus.CANCELLED,
  ],
  [ShippingStatus.OUT_FOR_DELIVERY]: [ShippingStatus.DELIVERED, ShippingStatus.CANCELLED],
  [ShippingStatus.DELIVERED]: [],
  [ShippingStatus.CANCELLED]: [],
};

function hashAccessToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

function isSerializationError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2034";
}

function canAccessAsAdmin(user: AuthUser | null): boolean {
  return user?.role === UserRole.ADMIN || user?.role === UserRole.SUPERADMIN;
}

function toOrderDetail(order: {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string;
  deliveryAddress: string | null;
  notes: string | null;
  subtotal: Prisma.Decimal;
  total: Prisma.Decimal;
  status: OrderStatus;
  shippingStatus: ShippingStatus;
  createdAt: Date;
  items: Array<{
    id: string;
    productId: string | null;
    productName: string;
    unitPrice: Prisma.Decimal;
    quantity: number;
    lineTotal: Prisma.Decimal;
  }>;
  payment: {
    id: string;
    method: string;
    status: PaymentStatus;
    amount: Prisma.Decimal;
    paidAt: Date | null;
  } | null;
  statusHistory: Array<{
    id: string;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    note: string | null;
    createdAt: Date;
  }>;
}) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    deliveryAddress: order.deliveryAddress,
    notes: order.notes,
    subtotal: order.subtotal.toFixed(2),
    total: order.total.toFixed(2),
    status: order.status,
    shippingStatus: order.shippingStatus,
    createdAt: order.createdAt,
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      unitPrice: item.unitPrice.toFixed(2),
      quantity: item.quantity,
      lineTotal: item.lineTotal.toFixed(2),
    })),
    payment: order.payment
      ? {
          id: order.payment.id,
          method: order.payment.method,
          status: order.payment.status,
          amount: order.payment.amount.toFixed(2),
          paidAt: order.payment.paidAt,
        }
      : null,
    statusHistory: order.statusHistory,
  };
}

@Injectable()
export class OrdersService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async checkout(dto: CheckoutDto) {
    const productIds = dto.items.map((item) => item.productId);
    if (new Set(productIds).size !== productIds.length) {
      throw new BadRequestException("Each product may only appear once in the checkout items.");
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const accessToken = randomBytes(32).toString("base64url");
      const orderNumber = `JD-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(8).toString("hex").toUpperCase()}`;

      try {
        const order = await this.prisma.$transaction(
          async (transaction) => {
            const products = await transaction.product.findMany({
              where: { id: { in: productIds }, isAvailable: true },
              select: { id: true, name: true, price: true },
            });
            if (products.length !== productIds.length) {
              throw new BadRequestException("One or more products are unavailable.");
            }

            const productsById = new Map(products.map((product) => [product.id, product]));
            const itemRows = dto.items.map((item) => {
              const product = productsById.get(item.productId);
              if (!product) {
                throw new BadRequestException("One or more products are unavailable.");
              }

              const lineTotal = product.price.mul(item.quantity);
              if (lineTotal.greaterThan("9999999999.99")) {
                throw new BadRequestException("An order item total exceeds the supported amount.");
              }

              return {
                productId: product.id,
                productName: product.name,
                unitPrice: product.price,
                quantity: item.quantity,
                lineTotal,
              };
            });
            const subtotal = itemRows.reduce(
              (sum, item) => sum.add(item.lineTotal),
              new Prisma.Decimal(0),
            );
            if (subtotal.greaterThan("9999999999.99")) {
              throw new BadRequestException("Order total exceeds the supported amount.");
            }

            return transaction.order.create({
              data: {
                orderNumber,
                accessTokenHash: hashAccessToken(accessToken),
                customerName: dto.customerName.trim(),
                customerEmail: dto.customerEmail?.trim().toLowerCase() || null,
                customerPhone: dto.customerPhone.trim(),
                deliveryAddress: dto.deliveryAddress?.trim() || null,
                notes: dto.notes?.trim() || null,
                subtotal,
                total: subtotal,
                status: OrderStatus.PENDING,
                shippingStatus: ShippingStatus.PENDING,
                items: { create: itemRows },
                payment: {
                  create: {
                    method: dto.paymentMethod,
                    status: PaymentStatus.PENDING,
                    amount: subtotal,
                  },
                },
                statusHistory: {
                  create: {
                    fromStatus: null,
                    toStatus: OrderStatus.PENDING,
                    note: "Order dibuat oleh pelanggan.",
                  },
                },
              },
              include: {
                items: true,
                payment: true,
                statusHistory: { orderBy: { createdAt: "asc" } },
              },
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );

        return { ...toOrderDetail(order), accessToken };
      } catch (error) {
        if (isUniqueConstraintError(error) && attempt < 2) {
          continue;
        }
        if (isUniqueConstraintError(error)) {
          throw new ConflictException("Could not allocate a unique order number. Please retry checkout.");
        }
        if (isSerializationError(error)) {
          throw new ConflictException("Product or order data changed during checkout. Please retry.");
        }
        throw error;
      }
    }

    throw new ConflictException("Could not allocate a unique order number. Please retry checkout.");
  }

  async list(query: ListOrdersQueryDto) {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.shippingStatus ? { shippingStatus: query.shippingStatus } : {}),
      ...(query.q?.trim()
        ? {
            OR: [
              { orderNumber: { contains: query.q.trim(), mode: "insensitive" as const } },
              { customerName: { contains: query.q.trim(), mode: "insensitive" as const } },
            ],
          }
        : {}),
    };
    const skip = (query.page - 1) * query.pageSize;

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: query.pageSize,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNumber: true,
          customerName: true,
          customerPhone: true,
          status: true,
          shippingStatus: true,
          total: true,
          createdAt: true,
          payment: { select: { method: true, status: true } },
          _count: { select: { items: true } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data: orders.map(({ _count, ...order }) => ({
        ...order,
        total: order.total.toFixed(2),
        itemCount: _count.items,
      })),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async getById(id: string, accessToken: string | undefined, user: AuthUser | null) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        payment: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!order) {
      throw new NotFoundException("Order not found.");
    }

    if (!canAccessAsAdmin(user) && !this.hasValidAccessToken(order.accessTokenHash, accessToken)) {
      throw new NotFoundException("Order not found.");
    }

    return toOrderDetail(order);
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto, user: AuthUser) {
    if (dto.status === undefined && dto.shippingStatus === undefined) {
      throw new BadRequestException("Provide an order status or shipping status to update.");
    }

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const current = await transaction.order.findUnique({ where: { id } });
          if (!current) {
            throw new NotFoundException("Order not found.");
          }

          if (
            dto.status !== undefined &&
            dto.status !== current.status &&
            !orderTransitions[current.status].includes(dto.status)
          ) {
            throw new ConflictException(`Order status cannot move from ${current.status} to ${dto.status}.`);
          }
          if (
            dto.shippingStatus !== undefined &&
            dto.shippingStatus !== current.shippingStatus &&
            !shippingTransitions[current.shippingStatus].includes(dto.shippingStatus)
          ) {
            throw new ConflictException(
              `Shipping status cannot move from ${current.shippingStatus} to ${dto.shippingStatus}.`,
            );
          }
          if (
            dto.status === OrderStatus.CANCELLED &&
            current.shippingStatus === ShippingStatus.DELIVERED
          ) {
            throw new ConflictException("A delivered order cannot be cancelled.");
          }
          if (
            dto.status === OrderStatus.CANCELLED &&
            dto.shippingStatus !== undefined &&
            dto.shippingStatus !== ShippingStatus.CANCELLED
          ) {
            throw new BadRequestException("Cancelling an order also requires cancelled shipping status.");
          }
          if (
            current.status === OrderStatus.CANCELLED &&
            dto.shippingStatus !== undefined &&
            dto.shippingStatus !== ShippingStatus.CANCELLED
          ) {
            throw new ConflictException("Cancelled orders cannot resume shipping.");
          }
          if (
            current.shippingStatus === ShippingStatus.CANCELLED &&
            dto.status !== undefined &&
            dto.status !== OrderStatus.CANCELLED
          ) {
            throw new ConflictException("An order with cancelled shipping cannot resume.");
          }

          const nextStatus = dto.status;
          const nextShippingStatus =
            nextStatus === OrderStatus.CANCELLED ? ShippingStatus.CANCELLED : dto.shippingStatus;
          const statusChanged = nextStatus !== undefined && nextStatus !== current.status;
          const updated = await transaction.order.update({
            where: { id },
            data: {
              ...(dto.status !== undefined ? { status: dto.status } : {}),
              ...(nextShippingStatus !== undefined
                ? { shippingStatus: nextShippingStatus }
                : {}),
              ...(statusChanged && nextStatus !== undefined
                ? {
                    statusHistory: {
                      create: {
                        fromStatus: current.status,
                        toStatus: nextStatus,
                        changedById: user.id,
                        note: dto.note?.trim() || null,
                      },
                    },
                  }
                : {}),
            },
            include: {
              items: true,
              payment: true,
              statusHistory: { orderBy: { createdAt: "asc" } },
            },
          });

          return toOrderDetail(updated);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isSerializationError(error)) {
        throw new ConflictException("Order status changed concurrently. Refresh and retry.");
      }
      throw error;
    }
  }

  private hasValidAccessToken(storedHash: string | null, accessToken: string | undefined): boolean {
    if (!storedHash || !accessToken) {
      return false;
    }

    const stored = Buffer.from(storedHash, "hex");
    const supplied = Buffer.from(hashAccessToken(accessToken), "hex");
    return stored.length === supplied.length && timingSafeEqual(stored, supplied);
  }
}
