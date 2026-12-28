import { Injectable } from "@nestjs/common";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";

@Injectable()
export class AuthService {
  getStatus(): PlaceholderResponseDto {
    return {
      status: "not_implemented",
      module: "auth",
      message: "JWT authentication and authorization are not implemented yet.",
    };
  }
}
