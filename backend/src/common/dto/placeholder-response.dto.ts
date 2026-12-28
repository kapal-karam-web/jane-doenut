import { ApiProperty } from "@nestjs/swagger";

export class PlaceholderResponseDto {
  @ApiProperty({ type: String, example: "not_implemented" })
  status!: string;

  @ApiProperty({ type: String, example: "products" })
  module!: string;

  @ApiProperty({ type: String, example: "Products endpoints are not implemented yet." })
  message!: string;
}
