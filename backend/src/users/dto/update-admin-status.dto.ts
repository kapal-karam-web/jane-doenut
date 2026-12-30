import { ApiProperty } from "@nestjs/swagger";
import { IsBoolean } from "class-validator";

export class UpdateAdminStatusDto {
  @ApiProperty({ type: Boolean, example: true })
  @IsBoolean()
  isActive!: boolean;
}
