import { ConfigService } from "@nestjs/config";

export interface JwtConfig {
  secret: string;
  expiresInSeconds: number;
}

export function getJwtConfig(config: ConfigService): JwtConfig {
  const secret = config.getOrThrow<string>("JWT_SECRET");
  if (secret.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters.");
  }

  const expiresIn = config.getOrThrow<string>("JWT_EXPIRES_IN");
  const match = /^([1-9]\d*)(s|m|h|d)$/.exec(expiresIn);
  if (!match) {
    throw new Error("JWT_EXPIRES_IN must be a positive duration such as 15m or 1h.");
  }

  const amount = Number(match[1]);
  const secondsPerUnit: Record<string, number> = {
    s: 1,
    m: 60,
    h: 60 * 60,
    d: 24 * 60 * 60,
  };
  const expiresInSeconds = amount * secondsPerUnit[match[2]];

  if (!Number.isSafeInteger(expiresInSeconds) || expiresInSeconds > 31 * 24 * 60 * 60) {
    throw new Error("JWT_EXPIRES_IN must not exceed 31 days.");
  }

  return { secret, expiresInSeconds };
}

export function getCookiePolicy(config: ConfigService) {
  const isProduction = config.get<string>("NODE_ENV") === "production";

  return {
    secure: isProduction,
    sameSite: isProduction ? ("none" as const) : ("lax" as const),
    path: "/api",
  };
}
