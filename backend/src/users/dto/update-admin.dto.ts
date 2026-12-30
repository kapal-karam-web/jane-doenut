import { ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, Matches, MaxLength, MinLength } from "class-validator";

import { UserRole } from "../../generated/prisma/enums";

export class UpdateAdminDto {
  @ApiPropertyOptional({ example: "Jane Admin" })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ example: "admin@janedoenut.com" })
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @ApiPropertyOptional({
    description: "Password baru. Minimal 12 karakter dengan huruf besar, huruf kecil, angka, dan simbol.",
  })
  @IsOptional()
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,128}$/, {
    message: "Password harus memiliki minimal 12 karakter, huruf besar, huruf kecil, angka, dan simbol.",
  })
  password?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }) => value === true || value === "true" ? true : value === false || value === "false" ? false : value)
  @IsBoolean()
  isActive?: boolean;
}
