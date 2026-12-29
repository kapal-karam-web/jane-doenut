import {
  Controller,
  Get,
  Body,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  ValidationPipe,
  UseGuards,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Request as ExpressRequest, Response } from "express";

import { CsrfGuard } from "../common/guards/csrf.guard";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { AuthUser } from "./auth.types";
import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME } from "./auth.constants";
import { CsrfResponseDto, LoginResponseDto, MeResponseDto } from "./dto/auth-response.dto";
import { LoginDto } from "./dto/login.dto";
import { AuthService } from "./auth.service";
import { CsrfService } from "./csrf.service";
import { getCookiePolicy } from "./jwt-config";

interface AuthenticatedRequest extends ExpressRequest {
  user: AuthUser;
}

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly authService: AuthService,
    @Inject(CsrfService) private readonly csrfService: CsrfService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  @Get("csrf")
  @ApiOperation({ summary: "Issue a signed CSRF token for browser requests" })
  @ApiOkResponse({ type: CsrfResponseDto })
  getCsrfToken(@Res({ passthrough: true }) response: Response) {
    const csrfToken = this.csrfService.createToken();
    response.cookie(CSRF_COOKIE_NAME, csrfToken, {
      ...getCookiePolicy(this.config),
      httpOnly: false,
      maxAge: 15 * 60 * 1000,
    });

    return { csrfToken };
  }

  @Post("login")
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: "Authenticate an existing admin account" })
  @ApiBody({ type: LoginDto })
  @ApiHeader({ name: "X-CSRF-Token", required: true })
  @ApiOkResponse({ type: LoginResponseDto, description: "JWT is issued only in an HttpOnly cookie." })
  @ApiBadRequestResponse({ description: "Login request validation failed." })
  @ApiUnauthorizedResponse({ description: "Email or password is invalid, or the account is inactive." })
  @ApiForbiddenResponse({ description: "CSRF validation failed." })
  async login(
    @Body(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        expectedType: LoginDto,
      }),
    )
    credentials: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(credentials);
    response.cookie(AUTH_COOKIE_NAME, result.accessToken, {
      ...getCookiePolicy(this.config),
      httpOnly: true,
      maxAge: result.expiresIn * 1000,
    });

    return {
      user: result.user,
      expiresIn: result.expiresIn,
    };
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  @ApiCookieAuth(AUTH_COOKIE_NAME)
  @ApiOperation({ summary: "Get the current active admin identity" })
  @ApiOkResponse({ type: MeResponseDto })
  @ApiUnauthorizedResponse({ description: "Authentication cookie is missing, invalid, expired, or inactive." })
  getCurrentUser(@Req() request: AuthenticatedRequest) {
    return { user: request.user };
  }

  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard, CsrfGuard)
  @ApiCookieAuth(AUTH_COOKIE_NAME)
  @ApiHeader({ name: "X-CSRF-Token", required: true })
  @ApiOperation({ summary: "Clear the browser authentication cookie" })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: "Cookies cleared; stateless JWT is not revoked." })
  @ApiUnauthorizedResponse({ description: "Authentication cookie is missing, invalid, or expired." })
  @ApiForbiddenResponse({ description: "CSRF validation failed." })
  logout(@Res({ passthrough: true }) response: Response): void {
    const policy = getCookiePolicy(this.config);
    response.clearCookie(AUTH_COOKIE_NAME, { ...policy, httpOnly: true });
    response.clearCookie(CSRF_COOKIE_NAME, { ...policy, httpOnly: false });
  }
}
