import { ApiProperty } from "@nestjs/swagger";
import { UserRole } from "../../generated/prisma/enums";

export class AuthUserDto {
  @ApiProperty({ type: String })
  id!: string;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ type: String, example: "admin@example.com" })
  email!: string;

  @ApiProperty({ type: String, enum: UserRole })
  role!: UserRole;
}

export class LoginResponseDto {
  @ApiProperty({ type: () => AuthUserDto })
  user!: AuthUserDto;

  @ApiProperty({ type: Number, example: 900, description: "Access cookie lifetime in seconds." })
  expiresIn!: number;
}

export class MeResponseDto {
  @ApiProperty({ type: () => AuthUserDto })
  user!: AuthUserDto;
}

export class CsrfResponseDto {
  @ApiProperty({
    type: String,
    description: "Send this value in the X-CSRF-Token header for state-changing requests.",
  })
  csrfToken!: string;
}
