import { randomBytes } from "node:crypto";

import { Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";

import { PrismaService } from "../prisma/prisma.service";
import { AuthUser } from "./auth.types";
import { getJwtConfig } from "./jwt-config";
import { LoginDto } from "./dto/login.dto";
import { PasswordService } from "./password.service";

@Injectable()
export class AuthService {
  private readonly jwtConfig: ReturnType<typeof getJwtConfig>;
  private readonly dummyPasswordHash: Promise<string>;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JwtService) private readonly jwtService: JwtService,
    @Inject(ConfigService) config: ConfigService,
    @Inject(PasswordService) private readonly passwordService: PasswordService,
  ) {
    this.jwtConfig = getJwtConfig(config);
    this.dummyPasswordHash = this.passwordService.hash(randomBytes(32).toString("hex"));
  }

  async login(credentials: LoginDto) {
    const email = credentials.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        passwordHash: true,
        role: true,
        isActive: true,
      },
    });

    const passwordHash = user?.passwordHash ?? (await this.dummyPasswordHash);
    const passwordMatches = await this.passwordService.verify(passwordHash, credentials.password);

    if (!user || !passwordMatches) {
      throw new UnauthorizedException("Invalid email or password.");
    }

    if (!user.isActive) {
      throw new UnauthorizedException("Akun Anda telah dinonaktifkan. Hubungi SuperAdmin untuk bantuan.");
    }

    const accessToken = await this.jwtService.signAsync({ sub: user.id });
    const safeUser: AuthUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    return {
      accessToken,
      expiresIn: this.jwtConfig.expiresInSeconds,
      user: safeUser,
    };
  }
}
