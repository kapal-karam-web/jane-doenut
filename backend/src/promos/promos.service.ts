import { Injectable } from "@nestjs/common";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";

@Injectable()
export class PromosService {
  getStatus(): PlaceholderResponseDto {
    return {
      status: "not_implemented",
      module: "promos",
      message: "Promo catalog operations are not implemented yet.",
    };
  }
}
