import { Injectable } from "@nestjs/common";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";

@Injectable()
export class LocationsService {
  getStatus(): PlaceholderResponseDto {
    return {
      status: "not_implemented",
      module: "locations",
      message: "Location operations are not implemented yet.",
    };
  }
}
