import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";
import { DashboardService } from "./dashboard.service";

@ApiTags("dashboard")
@Controller("dashboard")
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get("summary")
  @ApiOperation({ summary: "Report dashboard module implementation status" })
  @ApiResponse({ status: 200, type: PlaceholderResponseDto })
  getSummary() {
    return this.dashboardService.getStatus();
  }
}
