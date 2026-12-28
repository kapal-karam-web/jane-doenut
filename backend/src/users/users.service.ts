import { Injectable } from "@nestjs/common";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";

@Injectable()
export class UsersService {
  getStatus(): PlaceholderResponseDto {
    return {
      status: "not_implemented",
      module: "users",
      message: "Admin user management is not implemented yet.",
    };
  }
}
