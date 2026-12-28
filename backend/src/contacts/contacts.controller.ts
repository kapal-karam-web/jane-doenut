import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { PlaceholderResponseDto } from "../common/dto/placeholder-response.dto";
import { ContactsService } from "./contacts.service";

@ApiTags("contacts")
@Controller("contacts")
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get()
  @ApiOperation({ summary: "Report contacts module implementation status" })
  @ApiResponse({ status: 200, type: PlaceholderResponseDto })
  getStatus() {
    return this.contactsService.getStatus();
  }
}
