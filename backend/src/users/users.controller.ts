import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  ValidationPipe,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Request } from "express";

import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CsrfGuard } from "../common/guards/csrf.guard";
import { AUTH_COOKIE_NAME } from "../auth/auth.constants";
import { AuthUser } from "../auth/auth.types";
import { UserRole } from "../generated/prisma/enums";
import { CreateAdminDto } from "./dto/create-admin.dto";
import { ListUsersQueryDto } from "./dto/list-users-query.dto";
import { UpdateAdminDto } from "./dto/update-admin.dto";
import { UpdateAdminStatusDto } from "./dto/update-admin-status.dto";
import { UsersService } from "./users.service";

interface AuthenticatedRequest extends Request {
  user: AuthUser;
}

@ApiTags("users")
@Controller("users")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPERADMIN)
@ApiCookieAuth(AUTH_COOKIE_NAME)
export class UsersController {
  constructor(@Inject(UsersService) private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: "List admin accounts with search, role/status filters, and pagination" })
  @ApiOkResponse({ description: "Paginated admin account list." })
  @ApiUnauthorizedResponse({ description: "Missing or inactive authentication." })
  @ApiForbiddenResponse({ description: "Only SuperAdmins may access admin user management." })
  list(
    @Query(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        expectedType: ListUsersQueryDto,
      }),
    )
    query: ListUsersQueryDto,
  ) {
    return this.usersService.list(query);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get an admin account by id" })
  @ApiOkResponse({ description: "Admin account without password hash." })
  @ApiNotFoundResponse({ description: "Account not found." })
  getById(
    @Param("id", new ValidationPipe({ expectedType: String, transform: true })) id: string,
  ) {
    return this.usersService.getById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(CsrfGuard)
  @ApiHeader({ name: "X-CSRF-Token", required: true })
  @ApiOperation({ summary: "Create a new ADMIN account" })
  @ApiCreatedResponse({ description: "Admin account created with a hashed password." })
  @ApiBadRequestResponse({ description: "Request validation failed." })
  @ApiConflictResponse({ description: "Email is already in use." })
  create(
    @Body(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        expectedType: CreateAdminDto,
      }),
    )
    dto: CreateAdminDto,
  ) {
    return this.usersService.create(dto);
  }

  @Patch(":id")
  @UseGuards(CsrfGuard)
  @ApiHeader({ name: "X-CSRF-Token", required: true })
  @ApiOperation({ summary: "Update an admin account" })
  @ApiOkResponse({ description: "Updated admin account without password hash." })
  @ApiBadRequestResponse({ description: "No fields or invalid fields supplied." })
  @ApiConflictResponse({ description: "State conflict, duplicate email, or last SuperAdmin protection." })
  update(
    @Param("id", new ValidationPipe({ expectedType: String, transform: true })) id: string,
    @Body(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        expectedType: UpdateAdminDto,
      }),
    )
    dto: UpdateAdminDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.usersService.update(id, dto, request.user);
  }

  @Patch(":id/status")
  @UseGuards(CsrfGuard)
  @ApiHeader({ name: "X-CSRF-Token", required: true })
  @ApiOperation({ summary: "Activate or deactivate an admin account" })
  @ApiOkResponse({ description: "Account status updated." })
  @ApiConflictResponse({ description: "Self-change or last active SuperAdmin protection." })
  updateStatus(
    @Param("id", new ValidationPipe({ expectedType: String, transform: true })) id: string,
    @Body(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        expectedType: UpdateAdminStatusDto,
      }),
    )
    dto: UpdateAdminStatusDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.usersService.updateStatus(id, dto, request.user);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(CsrfGuard)
  @ApiHeader({ name: "X-CSRF-Token", required: true })
  @ApiOperation({ summary: "Safely deactivate an admin account" })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: "Account deactivated for audit and history safety." })
  @ApiConflictResponse({ description: "Self-change or last active SuperAdmin protection." })
  async deactivate(
    @Param("id", new ValidationPipe({ expectedType: String, transform: true })) id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    await this.usersService.deactivate(id, request.user);
  }
}
