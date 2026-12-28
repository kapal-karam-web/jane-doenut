import { Controller, Get, Inject, UseGuards } from "@nestjs/common";
import { ApiCookieAuth, ApiForbiddenResponse, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { AUTH_COOKIE_NAME } from "../auth/auth.constants";
import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";
import { UserRole } from "../generated/prisma/enums";
import { DashboardService } from "./dashboard.service";

@ApiTags("dashboard")
@Controller("dashboard")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPERADMIN)
@ApiCookieAuth(AUTH_COOKIE_NAME)
export class DashboardController {
  constructor(@Inject(DashboardService) private readonly dashboardService: DashboardService) {}

  @Get("summary")
  @ApiOperation({ summary: "Report dashboard module implementation status" })
  @ApiResponse({ status: 200, type: PlaceholderResponseDto })
  @ApiForbiddenResponse({ description: "Admin role required." })
  getSummary() {
    return this.dashboardService.getStatus();
  }
}
