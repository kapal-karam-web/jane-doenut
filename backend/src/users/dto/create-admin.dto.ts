import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from "class-validator";

export class CreateAdminDto {
  @ApiProperty({ example: "Jane Admin", minLength: 2, maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @ApiProperty({ example: "admin@janedoenut.com" })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({
    description: "Minimal 12 karakter, mengandung huruf besar, huruf kecil, angka, dan simbol.",
    example: "Admin-Jane123!",
  })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,128}$/, {
    message: "Password harus memiliki minimal 12 karakter, huruf besar, huruf kecil, angka, dan simbol.",
  })
  password!: string;
}
