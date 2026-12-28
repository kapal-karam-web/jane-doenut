import { ApiProperty } from "@nestjs/swagger";
import { UserRole } from "../../generated/prisma/enums";

export class AuthUserDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ example: "admin@example.com" })
  email!: string;

  @ApiProperty({ enum: UserRole })
  role!: UserRole;
}

export class LoginResponseDto {
  @ApiProperty({ type: AuthUserDto })
  user!: AuthUserDto;

  @ApiProperty({ example: 900, description: "Access cookie lifetime in seconds." })
  expiresIn!: number;
}

export class MeResponseDto {
  @ApiProperty({ type: AuthUserDto })
  user!: AuthUserDto;
}

export class CsrfResponseDto {
  @ApiProperty({ description: "Send this value in the X-CSRF-Token header for state-changing requests." })
  csrfToken!: string;
}
