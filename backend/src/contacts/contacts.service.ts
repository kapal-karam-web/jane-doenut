import { Injectable } from "@nestjs/common";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";

@Injectable()
export class ContactsService {
  getStatus(): PlaceholderResponseDto {
    return {
      status: "not_implemented",
      module: "contacts",
      message: "Contact message handling is not implemented yet.",
    };
  }
}
