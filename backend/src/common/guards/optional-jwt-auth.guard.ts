import { Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

import { AuthUser } from "../../auth/auth.types";

@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard("jwt") {
  handleRequest<TUser = AuthUser>(error: unknown, user: TUser | null | false): TUser | null {
    if (error) {
      throw error;
    }

    return user || null;
  }
}
