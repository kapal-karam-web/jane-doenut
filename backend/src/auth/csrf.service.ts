import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { getJwtConfig } from "./jwt-config";

@Injectable()
export class CsrfService {
  private readonly secret: string;

  constructor(@Inject(ConfigService) config: ConfigService) {
    this.secret = getJwtConfig(config).secret;
  }

  createToken(): string {
    const nonce = randomBytes(32).toString("hex");
    return `${nonce}.${this.sign(nonce)}`;
  }

  verifyToken(token: string): boolean {
    const [nonce, signature, ...rest] = token.split(".");
    if (
      !nonce ||
      !signature ||
      rest.length > 0 ||
      !/^[a-f0-9]{64}$/.test(nonce) ||
      !/^[a-f0-9]{64}$/.test(signature)
    ) {
      return false;
    }

    return this.safeEqual(signature, this.sign(nonce));
  }

  safeEqual(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);
    return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
  }

  private sign(nonce: string): string {
    return createHmac("sha256", this.secret).update(nonce).digest("hex");
  }
}
