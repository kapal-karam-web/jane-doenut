import { Controller, Get, Inject, UseGuards } from "@nestjs/common";
import { ApiCookieAuth, ApiForbiddenResponse, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { AUTH_COOKIE_NAME } from "../auth/auth.constants";
import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";
import { UserRole } from "../generated/prisma/enums";
import { UsersService } from "./users.service";

@ApiTags("users")
@Controller("users")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPERADMIN)
@ApiCookieAuth(AUTH_COOKIE_NAME)
export class UsersController {
  constructor(@Inject(UsersService) private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: "Report admin user module implementation status" })
  @ApiResponse({ status: 200, type: PlaceholderResponseDto })
  @ApiForbiddenResponse({ description: "Only SuperAdmins may access admin user management." })
  getStatus() {
    return this.usersService.getStatus();
  }
}
