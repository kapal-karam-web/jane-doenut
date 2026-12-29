import { IsEnum } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

import { PaymentStatus } from "../../generated/prisma/enums";

export class UpdatePaymentStatusDto {
  @ApiProperty({ enum: PaymentStatus })
  @IsEnum(PaymentStatus)
  status!: PaymentStatus;
}
