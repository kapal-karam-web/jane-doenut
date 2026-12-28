import { Injectable } from "@nestjs/common";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";

@Injectable()
export class DashboardService {
  getStatus(): PlaceholderResponseDto {
    return {
      status: "not_implemented",
      module: "dashboard",
      message: "Dashboard statistics are not implemented; no sample metrics are returned.",
    };
  }
}
