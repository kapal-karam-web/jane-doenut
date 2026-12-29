import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";
import { ProfileService } from "./profile.service";

@ApiTags("profile")
@Controller("profile")
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  @ApiOperation({ summary: "Report business profile module implementation status" })
  @ApiResponse({ status: 200, type: PlaceholderResponseDto })
  getStatus() {
    return this.profileService.getStatus();
  }
}
