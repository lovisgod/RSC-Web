import {
  Body,
  Controller,
  Get,
  MessageEvent,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Sse,
  UseGuards,
} from "@nestjs/common";
import { from, interval, map, Observable, startWith, switchMap } from "rxjs";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";

import type { AuthenticatedRequest } from "../auth/auth-request";
import { AuthGuard } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { UserRole } from "../auth/user-role.enum";
import { ApiMessage } from "../common/http/api-message.decorator";
import { RateLimit } from "../common/rate-limit/rate-limit.decorator";
import { RejectAssignedOrderDto } from "../orders/dto/orders.dto";
import { OrdersService } from "../orders/orders.service";
import { UpdateRiderAvailabilityDto } from "./dto/rider-availability.dto";
import { RecordRiderLocationDto, RiderDeliveriesQueryDto } from "./dto/rider-location.dto";
import { RidersService } from "./riders.service";

@ApiTags("Riders")
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller({ path: "riders", version: "1" })
export class RidersController {
  constructor(
    private readonly riders: RidersService,
    private readonly orders: OrdersService,
  ) {}

  @Post("me/heartbeat")
  @RateLimit({ limit: 6, windowSeconds: 60 })
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.RIDER)
  @ApiMessage("Rider app presence recorded")
  @ApiOperation({ summary: "Report rider app presence" })
  heartbeat(@Req() request: AuthenticatedRequest) {
    return this.riders.heartbeat(request.user!);
  }

  @Post("locations")
  @RateLimit({ limit: 12, windowSeconds: 60 })
  @ApiMessage("Rider location recorded")
  @ApiOperation({
    summary: "Record rider location",
    description:
      "Rider-only endpoint for posting the rider's current latitude and longitude. Include masterOrderId when the location update belongs to an active delivery so customers and admins can track the assigned rider.",
  })
  recordLocation(@Req() request: AuthenticatedRequest, @Body() input: RecordRiderLocationDto) {
    return this.riders.recordLocation(request.user!, input);
  }

  @Get("locations")
  @ApiMessage("Rider locations retrieved")
  @ApiOperation({
    summary: "List my rider locations",
    description:
      "Rider-only endpoint that returns the authenticated rider's recorded location history, newest first.",
  })
  listMine(@Req() request: AuthenticatedRequest) {
    return this.riders.listMine(request.user!);
  }

  @Sse("me/location/stream")
  @ApiOperation({
    summary: "Stream my NavNaija tracker location",
    description:
      "Rider-only SSE stream for the latest location received from the NavNaija tracking device. Phone GPS reporting is not used when NavNaija tracking is active.",
  })
  trackerLocationStream(@Req() request: AuthenticatedRequest): Observable<MessageEvent> {
    return interval(5_000).pipe(
      startWith(0),
      switchMap(() => from(this.riders.latestTrackerLocation(request.user!))),
      map((location) => ({ data: location ?? {} })),
    );
  }

  @Patch("me/availability")
  @RateLimit({ limit: 20, windowSeconds: 60 })
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.RIDER)
  @ApiMessage("Rider availability updated")
  @ApiOperation({
    summary: "Update my rider availability",
    description:
      "Rider-only endpoint for opting in or out of new delivery assignments. Unavailable riders are excluded from auto-assignment.",
  })
  updateAvailability(
    @Req() request: AuthenticatedRequest,
    @Body() input: UpdateRiderAvailabilityDto,
  ) {
    return this.riders.updateAvailability(request.user!, input);
  }

  @Get("me/deliveries")
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.RIDER)
  @ApiMessage("Rider completed deliveries retrieved")
  @ApiOperation({
    summary: "List my completed deliveries",
    description:
      "Rider-only endpoint that returns completed deliveries for the authenticated rider. Supports optional date range, payout status, delivery mode, and pagination filters.",
  })
  completedDeliveries(
    @Req() request: AuthenticatedRequest,
    @Query() query: RiderDeliveriesQueryDto,
  ) {
    return this.riders.completedDeliveries(request.user!, query);
  }

  @Get("me/assigned-orders")
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.RIDER)
  @ApiMessage("Rider assigned orders retrieved")
  @ApiOperation({
    summary: "List my assigned active orders",
    description:
      "Rider-only endpoint returning active auto-assigned dispatches. Assignment is accepted by default until the rider explicitly rejects an order.",
  })
  assignedOrders(@Req() request: AuthenticatedRequest) {
    return this.orders.listAssignedDispatches(request.user!);
  }

  @Patch("me/assigned-orders/:id/reject")
  @RateLimit({ limit: 10, windowSeconds: 60 })
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(UserRole.RIDER)
  @ApiMessage("Rider order assignment rejected")
  @ApiOperation({
    summary: "Reject an assigned order",
    description:
      "Rider-only endpoint for rejecting an auto-assigned order with a mandatory reason. The rejected rider is excluded from immediate reassignment.",
  })
  rejectAssignedOrder(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() input: RejectAssignedOrderDto,
  ) {
    return this.orders.rejectAssignedOrder(request.user!, id, input);
  }
}
