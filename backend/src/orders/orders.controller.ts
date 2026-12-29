import {
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  ValidationPipe,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiOkResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Request } from "express";

import { AUTH_COOKIE_NAME } from "../auth/auth.constants";
import { AuthUser } from "../auth/auth.types";
import { Roles } from "../common/decorators/roles.decorator";
import { CsrfGuard } from "../common/guards/csrf.guard";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { OptionalJwtAuthGuard } from "../common/guards/optional-jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { UserRole } from "../generated/prisma/enums";
import { CheckoutDto } from "./dto/checkout.dto";
import { ListOrdersQueryDto } from "./dto/list-orders-query.dto";
import { UpdateOrderStatusDto } from "./dto/update-order-status.dto";
import { OrdersService } from "./orders.service";

interface AuthenticatedRequest extends Request {
  user: AuthUser;
}

@ApiTags("orders")
@Controller("orders")
export class OrdersController {
  constructor(@Inject(OrdersService) private readonly ordersService: OrdersService) {}

  @Post()
  @UseGuards(CsrfGuard)
  @ApiHeader({ name: "X-CSRF-Token", required: true })
  @ApiOperation({ summary: "Create a public customer order and simulated pending payment" })
  @ApiBody({ type: CheckoutDto })
  @ApiCreatedResponse({ description: "Order detail and one-time customer access token." })
  @ApiBadRequestResponse({ description: "Invalid checkout data or unavailable product." })
  @ApiConflictResponse({ description: "Unique order number allocation or transaction conflict." })
  @ApiForbiddenResponse({ description: "CSRF validation failed." })
  checkout(
    @Body(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        expectedType: CheckoutDto,
      }),
    )
    dto: CheckoutDto,
  ) {
    return this.ordersService.checkout(dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPERADMIN)
  @ApiCookieAuth(AUTH_COOKIE_NAME)
  @ApiOperation({ summary: "List orders for admin with status filters and pagination" })
  @ApiOkResponse({ description: "Paginated order summaries." })
  @ApiForbiddenResponse({ description: "Admin role required." })
  list(
    @Query(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        expectedType: ListOrdersQueryDto,
      }),
    )
    query: ListOrdersQueryDto,
  ) {
    return this.ordersService.list(query);
  }

  @Get(":id")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiCookieAuth(AUTH_COOKIE_NAME)
  @ApiHeader({
    name: "X-Order-Access-Token",
    required: false,
    description: "Required for customers; admins may use their authenticated cookie.",
  })
  @ApiOperation({ summary: "Get order detail as its customer or an admin" })
  @ApiOkResponse({ description: "Order items, order/shipping/payment status, and history." })
  @ApiNotFoundResponse({ description: "Order not found or customer access token is invalid." })
  @ApiUnauthorizedResponse({ description: "Admin authentication cookie is invalid." })
  getById(
    @Param("id", new ValidationPipe({ expectedType: String, transform: true })) id: string,
    @Headers("x-order-access-token") accessToken: string | undefined,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.ordersService.getById(id, accessToken, request.user ?? null);
  }

  @Patch(":id/status")
  @UseGuards(JwtAuthGuard, RolesGuard, CsrfGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPERADMIN)
  @ApiCookieAuth(AUTH_COOKIE_NAME)
  @ApiHeader({ name: "X-CSRF-Token", required: true })
  @ApiOperation({ summary: "Update order and/or shipping status with transition validation" })
  @ApiBody({ type: UpdateOrderStatusDto })
  @ApiOkResponse({ description: "Updated order and status history." })
  @ApiBadRequestResponse({ description: "Invalid status update." })
  @ApiForbiddenResponse({ description: "Admin role required or CSRF validation failed." })
  @ApiUnauthorizedResponse({ description: "Admin authentication cookie is missing or invalid." })
  @ApiNotFoundResponse({ description: "Order not found." })
  @ApiConflictResponse({ description: "Requested status transition is not allowed." })
  updateStatus(
    @Param("id", new ValidationPipe({ expectedType: String, transform: true })) id: string,
    @Body(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        expectedType: UpdateOrderStatusDto,
      }),
    )
    dto: UpdateOrderStatusDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.ordersService.updateStatus(id, dto, request.user);
  }
}
