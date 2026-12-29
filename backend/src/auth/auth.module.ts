import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";

import { CsrfGuard } from "../common/guards/csrf.guard";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { PrismaModule } from "../prisma/prisma.module";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { CsrfService } from "./csrf.service";
import { getJwtConfig } from "./jwt-config";
import { JwtStrategy } from "./jwt.strategy";
import { PasswordService } from "./password.service";

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    PassportModule.register({ defaultStrategy: "jwt" }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const jwtConfig = getJwtConfig(config);
        return {
          secret: jwtConfig.secret,
          signOptions: { expiresIn: jwtConfig.expiresInSeconds },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    PasswordService,
    CsrfService,
    JwtAuthGuard,
    CsrfGuard,
    RolesGuard,
  ],
  exports: [AuthService, PasswordService, JwtModule, JwtAuthGuard, CsrfGuard, RolesGuard, CsrfService],
})
export class AuthModule {}
