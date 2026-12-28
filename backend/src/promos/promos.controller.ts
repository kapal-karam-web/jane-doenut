import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";
import { PromosService } from "./promos.service";

@ApiTags("promos")
@Controller("promos")
export class PromosController {
  constructor(private readonly promosService: PromosService) {}

  @Get()
  @ApiOperation({ summary: "Report promos module implementation status" })
  @ApiResponse({ status: 200, type: PlaceholderResponseDto })
  getStatus() {
    return this.promosService.getStatus();
  }
}
