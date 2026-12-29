import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";
import { LocationsService } from "./locations.service";

@ApiTags("locations")
@Controller("locations")
export class LocationsController {
  constructor(private readonly locationsService: LocationsService) {}

  @Get()
  @ApiOperation({ summary: "Report locations module implementation status" })
  @ApiResponse({ status: 200, type: PlaceholderResponseDto })
  getStatus() {
    return this.locationsService.getStatus();
  }
}
