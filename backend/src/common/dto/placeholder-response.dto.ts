import { ApiProperty } from "@nestjs/swagger";

export class PlaceholderResponseDto {
  @ApiProperty({ example: "not_implemented" })
  status!: string;

  @ApiProperty({ example: "products" })
  module!: string;

  @ApiProperty({ example: "Products endpoints are not implemented yet." })
  message!: string;
}
