import { Injectable } from "@nestjs/common";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";

@Injectable()
export class CategoriesService {
  getStatus(): PlaceholderResponseDto {
    return {
      status: "not_implemented",
      module: "categories",
      message: "Category operations are not implemented yet.",
    };
  }
}
