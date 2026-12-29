import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";
import { CategoriesService } from "./categories.service";

@ApiTags("categories")
@Controller("categories")
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: "Report categories module implementation status" })
  @ApiResponse({ status: 200, type: PlaceholderResponseDto })
  getStatus() {
    return this.categoriesService.getStatus();
  }
}
