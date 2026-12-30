import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { AuthUser } from "../auth/auth.types";
import { PasswordService } from "../auth/password.service";
import { Prisma } from "../generated/prisma/client";
import { UserRole } from "../generated/prisma/enums";
import { PrismaService } from "../prisma/prisma.service";
import { CreateAdminDto } from "./dto/create-admin.dto";
import { ListUsersQueryDto } from "./dto/list-users-query.dto";
import { UpdateAdminDto } from "./dto/update-admin.dto";
import { UpdateAdminStatusDto } from "./dto/update-admin-status.dto";

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

function isSerializationError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2034";
}

@Injectable()
export class UsersService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PasswordService) private readonly passwordService: PasswordService,
  ) {}

  async list(query: ListUsersQueryDto) {
    const where = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.q?.trim()
        ? {
            OR: [
              { name: { contains: query.q.trim(), mode: Prisma.QueryMode.insensitive } },
              { email: { contains: query.q.trim(), mode: Prisma.QueryMode.insensitive } },
            ],
          }
        : {}),
    };
    const skip = (query.page - 1) * query.pageSize;

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: query.pageSize,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { data: users, page: query.page, pageSize: query.pageSize, total };
  }

  async getById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!user) throw new NotFoundException("Admin user not found.");
    return user;
  }

  async create(dto: CreateAdminDto) {
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await this.passwordService.hash(dto.password);

    try {
      return await this.prisma.user.create({
        data: {
          name: dto.name.trim(),
          email,
          passwordHash,
          role: UserRole.ADMIN,
          isActive: true,
        },
        select: this.safeUserSelect(),
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException("Email is already in use.");
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateAdminDto, actor: AuthUser) {
    if (!dto.name && !dto.email && !dto.password && dto.role === undefined && dto.isActive === undefined) {
      throw new BadRequestException("Provide at least one field to update.");
    }

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const current = await transaction.user.findUnique({
            where: { id },
            select: { id: true, name: true, email: true, role: true, isActive: true },
          });
          if (!current) throw new NotFoundException("Admin user not found.");

          const nextRole = dto.role ?? current.role;
          const nextIsActive = typeof dto.isActive === "boolean" ? dto.isActive : current.isActive;

          if (current.id === actor.id && (nextRole !== current.role || nextIsActive !== current.isActive)) {
            throw new ConflictException("You cannot change your own role or activation status.");
          }

          if (
            current.role === UserRole.SUPERADMIN &&
            current.isActive &&
            (nextRole !== UserRole.SUPERADMIN || !nextIsActive)
          ) {
            const activeSuperAdmins = await transaction.user.count({
              where: { role: UserRole.SUPERADMIN, isActive: true },
            });
            if (activeSuperAdmins <= 1) {
              throw new ConflictException("The last active SuperAdmin cannot be deactivated or demoted.");
            }
          }

          const data: Record<string, unknown> = {};
          if (dto.name !== undefined) data.name = dto.name.trim();
          if (dto.email !== undefined) data.email = dto.email.trim().toLowerCase();
          if (dto.role !== undefined) data.role = dto.role;
          if (typeof dto.isActive === "boolean") data.isActive = dto.isActive;
          if (dto.password !== undefined) data.passwordHash = await this.passwordService.hash(dto.password);

          return await transaction.user.update({
            where: { id },
            data,
            select: this.safeUserSelect(),
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new ConflictException("Email is already in use.");
      if (isSerializationError(error)) throw new ConflictException("Account changed concurrently. Refresh and retry.");
      throw error;
    }
  }

  async updateStatus(id: string, dto: UpdateAdminStatusDto, actor: AuthUser) {
    return this.update(id, { isActive: dto.isActive }, actor);
  }

  async deactivate(id: string, actor: AuthUser): Promise<void> {
    await this.updateStatus(id, { isActive: false }, actor);
  }

  private safeUserSelect() {
    return {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    };
  }
}
