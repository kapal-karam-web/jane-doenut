import { Injectable } from "@nestjs/common";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";

@Injectable()
export class PaymentsService {
  getStatus(): PlaceholderResponseDto {
    return {
      status: "not_implemented",
      module: "payments",
      message: "Simulated payment records and payment status updates are not implemented yet.",
    };
  }
}
