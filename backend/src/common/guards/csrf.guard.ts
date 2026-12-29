import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from "@nestjs/common";
import { Request } from "express";

import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "../../auth/auth.constants";
import { CsrfService } from "../../auth/csrf.service";

interface CookieRequest extends Request {
  cookies: Record<string, string | undefined>;
}

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(@Inject(CsrfService) private readonly csrfService: CsrfService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<CookieRequest>();
    const cookieToken = request.cookies?.[CSRF_COOKIE_NAME];
    const headerToken = request.headers[CSRF_HEADER_NAME];

    if (
      typeof cookieToken !== "string" ||
      typeof headerToken !== "string" ||
      !this.csrfService.safeEqual(cookieToken, headerToken) ||
      !this.csrfService.verifyToken(headerToken)
    ) {
      throw new ForbiddenException("CSRF validation failed.");
    }

    return true;
  }
}
