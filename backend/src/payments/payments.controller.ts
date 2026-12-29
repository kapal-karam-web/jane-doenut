import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  UseGuards,
  ValidationPipe,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";

import { AUTH_COOKIE_NAME } from "../auth/auth.constants";
import { Roles } from "../common/decorators/roles.decorator";
import { CsrfGuard } from "../common/guards/csrf.guard";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { UserRole } from "../generated/prisma/enums";
import { UpdatePaymentStatusDto } from "./dto/update-payment-status.dto";
import { PaymentsService } from "./payments.service";

@ApiTags("payments")
@Controller("payments")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPERADMIN)
@ApiCookieAuth(AUTH_COOKIE_NAME)
export class PaymentsController {
  constructor(@Inject(PaymentsService) private readonly paymentsService: PaymentsService) {}

  @Get(":id")
  @ApiOperation({ summary: "Get a simulated payment record" })
  @ApiOkResponse({ description: "Payment method, independent payment status, and amount." })
  @ApiForbiddenResponse({ description: "Admin role required." })
  @ApiNotFoundResponse({ description: "Payment not found." })
  getById(@Param("id", new ValidationPipe({ expectedType: String, transform: true })) id: string) {
    return this.paymentsService.getById(id);
  }

  @Patch(":id/status")
  @UseGuards(CsrfGuard)
  @ApiHeader({ name: "X-CSRF-Token", required: true })
  @ApiOperation({ summary: "Update simulated payment status; no real payment provider is contacted" })
  @ApiOkResponse({ description: "Updated payment simulation." })
  @ApiForbiddenResponse({ description: "Admin role required or CSRF validation failed." })
  @ApiNotFoundResponse({ description: "Payment not found." })
  updateStatus(
    @Param("id", new ValidationPipe({ expectedType: String, transform: true })) id: string,
    @Body(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        expectedType: UpdatePaymentStatusDto,
      }),
    )
    dto: UpdatePaymentStatusDto,
  ) {
    return this.paymentsService.updateStatus(id, dto.status);
  }
}
