import { Injectable } from "@nestjs/common";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";

@Injectable()
export class ProductsService {
  getStatus(): PlaceholderResponseDto {
    return {
      status: "not_implemented",
      module: "products",
      message: "Product catalog operations are not implemented yet.",
    };
  }
}
