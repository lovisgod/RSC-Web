import { describe, expect, it, vi } from "vitest";

import { createApiClient, SERVER_ERROR_MESSAGE } from "./index";

describe("registration API client", () => {
  const menuItem = {
    id: "45ef3252-b96f-4308-b40e-391623b25ac9",
    outletId: "4273e96c-2887-49a5-a6d5-269f007f04f0",
    categoryId: "35df7fe2-f6cd-483e-a0a2-b2331c4f4fb9",
    name: "Jollof Rice",
    description: null,
    imageUrl: null,
    priceMinor: 450000,
    currency: "NGN",
    isAvailable: true,
    sortOrder: 0,
    createdAt: "2026-06-23T10:00:00.000Z",
    updatedAt: "2026-06-23T10:00:00.000Z",
    deletedAt: null,
  };

  it("posts the typed registration shape to the versioned API", async () => {
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            customerId: "2abf9577-027c-4936-83a8-e004fd56a46e",
            status: "UNVERIFIED",
            otpExpiresInSeconds: 600,
            verificationChannels: { email: false, phone: false },
          },
          message: "Customer registered; verification codes sent",
          status: 201,
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });

    await client.registerCustomer({
      name: "Ada Okafor",
      phone: "08031234567",
      email: "ADA@EXAMPLE.COM",
      password: "SecureP@ss1",
    });

    expect(requestFetch).toHaveBeenCalledWith(
      "https://api-dev.rscapp.xyz/api/v1/auth/register",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "Ada Okafor",
          phone: "08031234567",
          email: "ada@example.com",
          password: "SecureP@ss1",
        }),
      }),
    );
  });

  it("posts user verification to the versioned API", async () => {
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            customerId: "2abf9577-027c-4936-83a8-e004fd56a46e",
            status: "ACTIVE",
            channel: "email",
            verifiedAt: "2026-06-23T10:00:00.000Z",
            verificationChannels: { email: true, phone: false },
          },
          message: "User verified successfully",
          status: 200,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });

    await client.verifyUser({
      channel: "email",
      email: "ADA@EXAMPLE.COM",
      code: "193847",
    });

    expect(requestFetch).toHaveBeenCalledWith(
      "https://api-dev.rscapp.xyz/api/v1/auth/verify-user",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          channel: "email",
          email: "ada@example.com",
          code: "193847",
        }),
      }),
    );
  });

  it("posts resend verification code requests to the versioned API", async () => {
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            sent: true,
            channel: "email",
            otpExpiresInSeconds: 600,
          },
          message: "Verification code resent",
          status: 200,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });

    await client.resendVerificationCode({
      channel: "email",
      email: "ADA@EXAMPLE.COM",
    });

    expect(requestFetch).toHaveBeenCalledWith(
      "https://api-dev.rscapp.xyz/api/v1/auth/resend-verification-code",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          channel: "email",
          email: "ada@example.com",
        }),
      }),
    );
  });

  it("posts login credentials to the versioned API", async () => {
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            user: {
              id: "2abf9577-027c-4936-83a8-e004fd56a46e",
              role: "CUSTOMER",
              outletId: null,
            },
            accessTokenExpiresInSeconds: 900,
            refreshTokenExpiresInSeconds: 604800,
          },
          message: "Login successful",
          status: 200,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });

    await client.login({
      identifier: "ADA@EXAMPLE.COM",
      password: "SecureP@ss1",
    });

    expect(requestFetch).toHaveBeenCalledWith(
      "https://api-dev.rscapp.xyz/api/v1/auth/login",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          identifier: "ada@example.com",
          password: "SecureP@ss1",
        }),
      }),
    );
  });

  it("refreshes and retries once when an authenticated request returns 401", async () => {
    const requestFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              errors: ["Authentication token is expired or invalid"],
              path: "/api/v1/users/me",
              requestId: "req_1",
              timestamp: "2026-08-12T10:00:00.000Z",
            },
            message: "Authentication token is expired or invalid",
            status: 401,
          }),
          { status: 401, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              user: {
                id: "2abf9577-027c-4936-83a8-e004fd56a46e",
                role: "CUSTOMER",
                outletId: null,
              },
              accessTokenExpiresInSeconds: 900,
              refreshTokenExpiresInSeconds: 604800,
            },
            message: "Session refreshed",
            status: 200,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "2abf9577-027c-4936-83a8-e004fd56a46e",
              name: "Ada Okafor",
              role: "CUSTOMER",
              outletId: null,
              avatarUrl: null,
              email: "ada@example.com",
              phone: "+2348031234567",
              verificationChannels: { email: true, phone: true },
              pendingVerificationChannels: { email: false, phone: false },
            },
            message: "Profile retrieved",
            status: 200,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    const onUnauthorized = vi.fn();
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
      onUnauthorized,
    });

    await expect(client.getProfile()).resolves.toMatchObject({
      id: "2abf9577-027c-4936-83a8-e004fd56a46e",
    });

    expect(requestFetch).toHaveBeenNthCalledWith(
      2,
      "https://api-dev.rscapp.xyz/api/v1/auth/refresh",
      expect.objectContaining({ method: "POST" }),
    );
    expect(requestFetch).toHaveBeenNthCalledWith(
      3,
      "https://api-dev.rscapp.xyz/api/v1/users/me",
      expect.any(Object),
    );
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("posts outlet admin creation to the versioned API", async () => {
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            id: "b709c9f9-7d01-4d84-90d6-50b0ad470bc5",
            name: "Outlet Manager",
            role: "ADMIN",
            outletId: "4273e96c-2887-49a5-a6d5-269f007f04f0",
            temporaryPassword: "e9FPuxWz3zRaAa1!",
          },
          message: "Admin created successfully",
          status: 201,
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });

    await client.createAdmin({
      name: "Outlet Manager",
      email: "MANAGER@EXAMPLE.COM",
      phone: "08031234567",
      outletId: "4273e96c-2887-49a5-a6d5-269f007f04f0",
      role: "ADMIN",
    });

    expect(requestFetch).toHaveBeenCalledWith(
      "https://api-dev.rscapp.xyz/api/v1/auth/admins",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "Outlet Manager",
          email: "manager@example.com",
          phone: "08031234567",
          outletId: "4273e96c-2887-49a5-a6d5-269f007f04f0",
          role: "ADMIN",
        }),
      }),
    );
  });

  it("uploads the active user's avatar as multipart form data", async () => {
    const profile = {
      id: "2abf9577-027c-4936-83a8-e004fd56a46e",
      name: "Ada Okafor",
      role: "CUSTOMER",
      outletId: null,
      avatarUrl: "https://res.cloudinary.com/rsc/image/upload/user-avatars/ada.webp",
      email: "ada@example.com",
      phone: "+2348031234567",
      verificationChannels: { email: true, phone: true },
      pendingVerificationChannels: { email: false, phone: false },
    };
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: profile,
          message: "Avatar uploaded successfully",
          status: 200,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });
    const file = new File(["avatar"], "avatar.webp", { type: "image/webp" });

    await expect(client.uploadAvatar(file)).resolves.toEqual(profile);

    const [, init] = requestFetch.mock.calls[0] as [string, RequestInit];
    expect(requestFetch).toHaveBeenCalledWith(
      "https://api-dev.rscapp.xyz/api/v1/users/me/avatar",
      expect.objectContaining({ method: "POST" }),
    );
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get("file")).toBe(file);
    expect(new Headers(init.headers).has("content-type")).toBe(false);
  });

  it("verifies a pending profile change with only the six-digit code", async () => {
    const profile = {
      id: "2abf9577-027c-4936-83a8-e004fd56a46e",
      name: "Ada Okafor",
      role: "CUSTOMER",
      outletId: null,
      avatarUrl: null,
      email: "new@example.com",
      phone: "+2348031234567",
      verificationChannels: { email: true, phone: true },
      pendingVerificationChannels: { email: false, phone: false },
    };
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: profile,
          message: "Profile change verified",
          status: 200,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });

    await expect(client.verifyProfileChange({ code: "482901" })).resolves.toEqual(profile);
    expect(requestFetch).toHaveBeenCalledWith(
      "https://api-dev.rscapp.xyz/api/v1/users/me/verify-change",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ code: "482901" }),
      }),
    );
  });

  it("deletes the active user's account through the delete endpoint", async () => {
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: { deleted: true },
          message: "Account deleted successfully",
          status: 200,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });

    await expect(client.deleteAccount()).resolves.toEqual({ deleted: true });
    expect(requestFetch).toHaveBeenCalledWith(
      "https://api-dev.rscapp.xyz/api/v1/users/me",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("lists audit logs with filters", async () => {
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            auditLogs: [
              {
                id: "45ef3252-b96f-4308-b40e-391623b25ac9",
                actorId: "2abf9577-027c-4936-83a8-e004fd56a46e",
                actorRole: "SUPER_ADMIN",
                action: "DELETE /api/v1/users/me",
                method: "DELETE",
                path: "/api/v1/users/me",
                statusCode: 200,
                resourceType: "users",
                resourceId: null,
                requestId: "request-1",
                ipAddress: "127.0.0.1",
                userAgent: "Vitest",
                metadata: { body: {} },
                createdAt: "2026-07-18T19:00:00.000Z",
              },
            ],
            total: 1,
            limit: 20,
            offset: 0,
            next: null,
            previous: null,
            hasNext: false,
            hasPrevious: false,
          },
          message: "Audit logs retrieved",
          status: 200,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });

    await expect(client.listAuditLogs({ limit: 20, resourceType: "users" })).resolves.toEqual(
      expect.objectContaining({ total: 1 }),
    );
    expect(requestFetch).toHaveBeenCalledWith(
      "https://api-dev.rscapp.xyz/api/v1/audit-logs?limit=20&resourceType=users",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("lists menu items for an outlet", async () => {
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [menuItem],
          message: "Menu items retrieved",
          status: 200,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });

    await client.listMenuItems({ outletId: "4273e96c-2887-49a5-a6d5-269f007f04f0" });

    expect(requestFetch).toHaveBeenCalledWith(
      "https://api-dev.rscapp.xyz/api/v1/menu-items?outletId=4273e96c-2887-49a5-a6d5-269f007f04f0",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("patches menu item availability to the real-time toggle endpoint", async () => {
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: { ...menuItem, isAvailable: false },
          message: "Menu item availability updated successfully",
          status: 200,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });

    await client.updateMenuItemAvailability("45ef3252-b96f-4308-b40e-391623b25ac9", {
      isAvailable: false,
    });

    expect(requestFetch).toHaveBeenCalledWith(
      "https://api-dev.rscapp.xyz/api/v1/menu-items/45ef3252-b96f-4308-b40e-391623b25ac9/availability",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ isAvailable: false }),
      }),
    );
  });

  it("rates a menu item using the customer rating endpoint", async () => {
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: { ...menuItem, ratingAverage: 5, ratingCount: 1 },
          message: "Menu item rated successfully",
          status: 200,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });

    await client.rateMenuItem(menuItem.id, { rating: 5 });

    expect(requestFetch).toHaveBeenCalledWith(
      `https://api-dev.rscapp.xyz/api/v1/menu-items/${menuItem.id}/rating`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ rating: 5 }),
      }),
    );
  });

  it("gets and updates platform charges using the published contract", async () => {
    const platformCharges = {
      platformCommissionBps: 1500,
      defaultVatBps: 750,
      consumptionTaxBps: 500,
      consumptionTaxEnabled: false,
      singleFlatDeliveryEnabled: false,
      deliveryFeeMinor: 150000,
      serviceFeeMinor: 5000,
      currency: "NGN",
    };
    const requestFetch = vi.fn().mockImplementation(
      () =>
        new Response(
          JSON.stringify({
            data: platformCharges,
            message: "Platform charges retrieved",
            status: 200,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
    });

    await expect(client.getPlatformCharges()).resolves.toEqual(platformCharges);
    await client.updatePlatformCharges({
      platformCommissionBps: 1200,
      serviceFeeMinor: 0,
    });

    expect(requestFetch).toHaveBeenLastCalledWith(
      "https://api-dev.rscapp.xyz/api/v1/payments/platform-charges",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({
          platformCommissionBps: 1200,
          serviceFeeMinor: 0,
        }),
      }),
    );
  });

  it("notifies the host application when a request is unauthorized", async () => {
    const onUnauthorized = vi.fn();
    const requestFetch = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 }),
      );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
      onUnauthorized,
    });

    await expect(client.listOutlets()).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledOnce();
    expect(onUnauthorized).toHaveBeenCalledWith("/api/v1/outlets");
  });

  it("gets the latest rider location for a master order", async () => {
    const requestFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            riderId: "2abf9577-027c-4936-83a8-e004fd56a46e",
            masterOrderId: "4273e96c-2887-49a5-a6d5-269f007f04f0",
            latitude: 6.5244,
            longitude: 3.3792,
            recordedAt: "2026-07-04T10:00:00.000Z",
          },
          message: "Latest rider location retrieved",
          status: 200,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.dineout.com.ng",
      fetch: requestFetch,
    });

    await expect(
      client.getRiderLocation("4273e96c-2887-49a5-a6d5-269f007f04f0"),
    ).resolves.toMatchObject({
      latitude: 6.5244,
      longitude: 3.3792,
    });
    expect(requestFetch).toHaveBeenCalledWith(
      "https://api-dev.dineout.com.ng/api/v1/orders/4273e96c-2887-49a5-a6d5-269f007f04f0/rider-location",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("requests all operations stats endpoints", async () => {
    const responses = [
      {
        data: {
          activeOutlets: 4,
          openMasterOrders: 17,
          delayedSubOrders: 2,
          pendingSettlements: 5,
        },
        message: "Operations summary retrieved",
        status: 200,
      },
      {
        data: {
          range: "LAST_7_DAYS",
          outletId: null,
          points: [
            {
              bucketStart: "2026-07-04T00:00:00.000Z",
              label: "Jul 4",
              orderCount: 8,
            },
          ],
        },
        message: "Order pulse retrieved",
        status: 200,
      },
      {
        data: {
          outletId: null,
          delayedKitchenTickets: 2,
          oldestDelayMinutes: 19,
          pausedOutlets: 1,
          items: [
            {
              type: "DELAYED_KITCHEN_TICKETS",
              count: 2,
              oldestDelayMinutes: 19,
            },
            { type: "PAUSED_OUTLETS", count: 1 },
          ],
        },
        message: "Operations queue retrieved",
        status: 200,
      },
    ];
    const requestFetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify(responses.shift()), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    const client = createApiClient({
      baseUrl: "https://api-dev.dineout.com.ng",
      fetch: requestFetch,
    });

    await client.getOperationsSummary();
    await client.getOrderPulse({ range: "LAST_7_DAYS" });
    await client.getOperationsQueue();

    expect(requestFetch).toHaveBeenNthCalledWith(
      1,
      "https://api-dev.dineout.com.ng/api/v1/stats/operations/summary",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(requestFetch).toHaveBeenNthCalledWith(
      2,
      "https://api-dev.dineout.com.ng/api/v1/stats/operations/order-pulse?range=LAST_7_DAYS",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(requestFetch).toHaveBeenNthCalledWith(
      3,
      "https://api-dev.dineout.com.ng/api/v1/stats/operations/queue",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("sanitizes server errors and notifies the host application", async () => {
    const onServerError = vi.fn();
    const requestFetch = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ message: "Database connection details" }), { status: 500 }),
      );
    const client = createApiClient({
      baseUrl: "https://api-dev.rscapp.xyz/",
      fetch: requestFetch,
      onServerError,
    });

    await expect(client.listOutlets()).rejects.toMatchObject({
      status: 500,
      message: SERVER_ERROR_MESSAGE,
    });
    expect(onServerError).toHaveBeenCalledWith("/api/v1/outlets", 500);
  });
});
