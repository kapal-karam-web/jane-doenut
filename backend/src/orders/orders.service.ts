import { Injectable } from "@nestjs/common";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";

@Injectable()
export class OrdersService {
  getStatus(): PlaceholderResponseDto {
    return {
      status: "not_implemented",
      module: "orders",
      message: "Order creation, pricing, and status management are not implemented yet.",
    };
  }
}
