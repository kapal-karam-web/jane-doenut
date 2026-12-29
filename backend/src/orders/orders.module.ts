import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module";
import { OptionalJwtAuthGuard } from "../common/guards/optional-jwt-auth.guard";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";

@Module({
  imports: [AuthModule],
  controllers: [OrdersController],
  providers: [OrdersService, OptionalJwtAuthGuard],
  exports: [OrdersService],
})
export class OrdersModule {}
