import { Injectable } from "@nestjs/common";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";

@Injectable()
export class ProfileService {
  getStatus(): PlaceholderResponseDto {
    return {
      status: "not_implemented",
      module: "profile",
      message: "Business profile operations are not implemented yet.",
    };
  }
}
