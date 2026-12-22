import type { Repository } from "typeorm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PiiCryptoService } from "../common/security/pii-crypto.service";
import { Customer } from "../auth/customer.entity";
import { CustomerStatus } from "../auth/customer-status.enum";
import { UserRole } from "../auth/user-role.enum";
import type { EmailSender } from "../auth/email/email-sender";
import type { PhoneOtpService } from "../auth/otp/phone-otp.service";
import type { SmsSender } from "../auth/sms/sms-sender";
import type { MediaService } from "../media/media.service";
import type { MasterOrder } from "../orders/master-order.entity";
import { UsersService } from "./users.service";

describe(UsersService.name, () => {
  const superAdmin = {
    id: "31a2df7e-7f2a-4433-9d5e-1caad0f91c4d",
    role: UserRole.SUPER_ADMIN,
    sessionId: "session-1",
    accessTokenId: "access-token-1",
  };
  const admin = Object.assign(new Customer(), {
    id: "b709c9f9-7d01-4d84-90d6-50b0ad470bc5",
    name: "Outlet Manager",
    role: UserRole.ADMIN,
    outletId: "4273e96c-2887-49a5-a6d5-269f007f04f0",
    avatarUrl: "https://cdn.example.com/avatar.png",
    emailEncrypted: "encrypted:manager@example.com",
    phoneEncrypted: "encrypted:+2348031234567",
    status: CustomerStatus.ACTIVE,
    createdAt: new Date("2026-07-02T08:00:00.000Z"),
    updatedAt: new Date("2026-07-02T09:00:00.000Z"),
  });
  let users: {
    create: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    softRemove: ReturnType<typeof vi.fn>;
    createQueryBuilder: ReturnType<typeof vi.fn>;
  };
  let masterOrders: {
    query: ReturnType<typeof vi.fn>;
  };
  let emailSender: {
    sendTemporaryPassword: ReturnType<typeof vi.fn>;
  };
  let phoneOtp: {
    revoke: ReturnType<typeof vi.fn>;
    revokeEmail: ReturnType<typeof vi.fn>;
    revokePasswordReset: ReturnType<typeof vi.fn>;
  };
  let service: UsersService;

  beforeEach(() => {
    users = {
      create: vi.fn((value: Partial<Customer>) => Object.assign(new Customer(), value)),
      find: vi.fn().mockResolvedValue([admin]),
      findOne: vi.fn().mockResolvedValue(admin),
      findOneBy: vi.fn().mockResolvedValue(admin),
      save: vi.fn((user: Customer) =>
        Promise.resolve(
          Object.assign(user, {
            id: user.id ?? "721da55a-e320-410e-a22a-f88fb66d6d45",
            createdAt: user.createdAt ?? new Date("2026-07-02T08:00:00.000Z"),
            updatedAt: user.updatedAt ?? new Date("2026-07-02T09:00:00.000Z"),
          }),
        ),
      ),
      softRemove: vi.fn().mockResolvedValue(admin),
      createQueryBuilder: vi.fn(),
    };
    masterOrders = {
      query: vi.fn().mockResolvedValue([]),
    };
    const piiCrypto = {
      decrypt: vi.fn((value: string) => value.replace(/^encrypted:/, "")),
      encrypt: vi.fn((value: string) => `encrypted:${value}`),
      searchHash: vi.fn((value: string) => `hash:${value}`),
    };
    emailSender = {
      sendTemporaryPassword: vi.fn().mockResolvedValue(undefined),
    };
    phoneOtp = {
      revoke: vi.fn().mockResolvedValue(undefined),
      revokeEmail: vi.fn().mockResolvedValue(undefined),
      revokePasswordReset: vi.fn().mockResolvedValue(undefined),
    };

    service = new UsersService(
      users as unknown as Repository<Customer>,
      masterOrders as unknown as Repository<MasterOrder>,
      piiCrypto as unknown as PiiCryptoService,
      phoneOtp as unknown as PhoneOtpService,
      {} as SmsSender,
      emailSender as unknown as EmailSender,
      {} as MediaService,
    );
  });

  it("lists active outlet admins for super admins", async () => {
    await expect(service.listOutletAdmins(superAdmin)).resolves.toEqual([
      {
        id: admin.id,
        name: "Outlet Manager",
        role: UserRole.ADMIN,
        outletId: "4273e96c-2887-49a5-a6d5-269f007f04f0",
        email: "manager@example.com",
        phone: "+2348031234567",
        status: CustomerStatus.ACTIVE,
        createdAt: "2026-07-02T08:00:00.000Z",
        updatedAt: "2026-07-02T09:00:00.000Z",
      },
    ]);

    expect(users.find).toHaveBeenCalledWith({
      where: {
        role: expect.objectContaining({ _value: [UserRole.ADMIN, UserRole.KITCHEN] }) as unknown,
      },
      order: { createdAt: "DESC" },
    });
  });

  it("lists platform customer users with order activity for super admins", async () => {
    const customer = Object.assign(new Customer(), {
      id: "2abf9577-027c-4936-83a8-e004fd56a46e",
      name: "Ada Customer",
      role: UserRole.CUSTOMER,
      status: CustomerStatus.ACTIVE,
      avatarUrl: null,
      emailEncrypted: "encrypted:ada@example.com",
      phoneEncrypted: "encrypted:+2348031234567",
      emailVerifiedAt: new Date("2026-07-02T08:30:00.000Z"),
      phoneVerifiedAt: null,
      fcmToken: "fcm-token",
      createdAt: new Date("2026-07-01T08:00:00.000Z"),
      updatedAt: new Date("2026-07-02T09:00:00.000Z"),
    });
    const builder = {
      where: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      take: vi.fn().mockReturnThis(),
      getManyAndCount: vi.fn().mockResolvedValue([[customer], 1]),
    };
    users.createQueryBuilder.mockReturnValue(builder);
    masterOrders.query.mockResolvedValue([
      {
        customer_id: customer.id,
        order_count: 3,
        total_spend_minor: 185000,
        last_order_at: new Date("2026-07-30T12:00:00.000Z"),
      },
    ]);

    await expect(
      service.listPlatformUsers(superAdmin, {
        page: 1,
        limit: 25,
        status: CustomerStatus.ACTIVE,
        q: "Ada",
      }),
    ).resolves.toEqual({
      users: [
        {
          id: customer.id,
          name: "Ada Customer",
          email: "ada@example.com",
          phone: "+2348031234567",
          status: CustomerStatus.ACTIVE,
          role: UserRole.CUSTOMER,
          avatarUrl: null,
          emailVerifiedAt: "2026-07-02T08:30:00.000Z",
          phoneVerifiedAt: null,
          hasDeviceToken: true,
          orderCount: 3,
          totalSpendMinor: 185000,
          lastOrderAt: "2026-07-30T12:00:00.000Z",
          createdAt: "2026-07-01T08:00:00.000Z",
          updatedAt: "2026-07-02T09:00:00.000Z",
        },
      ],
      total: 1,
      limit: 25,
      offset: 0,
      next: null,
      previous: null,
      hasNext: false,
      hasPrevious: false,
    });
    expect(builder.where).toHaveBeenCalledWith("user.role = :role", {
      role: UserRole.CUSTOMER,
    });
    expect(builder.andWhere).toHaveBeenCalledWith("user.status = :status", {
      status: CustomerStatus.ACTIVE,
    });
    expect(masterOrders.query).toHaveBeenCalledWith(expect.stringContaining("master_orders"), [
      [customer.id],
    ]);
  });

  it("returns the uploaded avatar URL on the active user's profile", async () => {
    await expect(
      service.getProfile({
        id: admin.id,
        role: UserRole.ADMIN,
        sessionId: "session-1",
        accessTokenId: "access-token-1",
      }),
    ).resolves.toMatchObject({
      id: admin.id,
      avatarUrl: "https://cdn.example.com/avatar.png",
      email: "manager@example.com",
      phone: "+2348031234567",
    });
  });

  it("anonymizes and soft-deletes the active user's own account", async () => {
    await expect(
      service.deleteMyAccount({
        id: admin.id,
        role: UserRole.ADMIN,
        sessionId: "session-1",
        accessTokenId: "access-token-1",
      }),
    ).resolves.toEqual({ deleted: true });

    expect(users.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: admin.id,
        name: "Deleted user",
        status: CustomerStatus.SUSPENDED,
        phoneEncrypted: "encrypted:deleted-phone:b709c9f9-7d01-4d84-90d6-50b0ad470bc5",
        phoneHash: "hash:deleted-phone:b709c9f9-7d01-4d84-90d6-50b0ad470bc5",
        emailEncrypted:
          "encrypted:deleted-email:b709c9f9-7d01-4d84-90d6-50b0ad470bc5@deleted.local",
        emailHash: "hash:deleted-email:b709c9f9-7d01-4d84-90d6-50b0ad470bc5",
        avatarUrl: null,
        fcmToken: null,
        pendingPhoneEncrypted: null,
        pendingPhoneHash: null,
        pendingEmailEncrypted: null,
        pendingEmailHash: null,
        notificationPreferences: {},
      }),
    );
    expect(phoneOtp.revoke).toHaveBeenCalledWith(admin.id);
    expect(phoneOtp.revokeEmail).toHaveBeenCalledWith(admin.id);
    expect(phoneOtp.revokePasswordReset).toHaveBeenCalledWith(admin.id);
    expect(users.softRemove).toHaveBeenCalledWith(expect.objectContaining({ id: admin.id }));
  });

  it("soft-deletes outlet admins through the role-specific path", async () => {
    await expect(service.deleteOutletAdmin(superAdmin, admin.id)).resolves.toEqual({
      deleted: true,
    });

    expect(users.findOneBy).toHaveBeenCalledWith({
      id: admin.id,
      role: expect.objectContaining({ _value: [UserRole.ADMIN, UserRole.KITCHEN] }) as unknown,
    });
    expect(users.softRemove).toHaveBeenCalledWith(admin);
  });

  describe("owner super admin management", () => {
    const owner = {
      ...superAdmin,
      id: "428b49d2-a47a-45d9-bcf2-a40c0772b804",
      role: UserRole.OWNER,
    };
    const input = {
      name: "Test Admin",
      email: "test-admin@example.com",
      phone: "08031239999",
      password: "staging-test-example-password",
    };

    it("creates an active super admin without returning the password", async () => {
      users.findOneBy.mockResolvedValue(null);
      const result = await service.createSuperAdmin(owner, input);
      expect(result).toMatchObject({
        name: input.name,
        email: input.email,
        status: CustomerStatus.ACTIVE,
      });
      expect(result).not.toHaveProperty("passwordHash");
      const saved = users.save.mock.calls[0]?.[0] as Customer | undefined;
      expect(saved).toMatchObject({ role: UserRole.SUPER_ADMIN, outletId: null });
      expect(typeof saved?.passwordHash).toBe("string");
      expect(saved?.passwordHash).not.toBe(input.password);
    });

    it("restricts all management actions to Owner and scopes the list and removal by role", async () => {
      await expect(service.listSuperAdmins(superAdmin)).rejects.toThrow("Only the owner");
      await expect(service.createSuperAdmin(superAdmin, input)).rejects.toThrow("Only the owner");
      await expect(service.deleteSuperAdmin(superAdmin, admin.id)).rejects.toThrow(
        "Only the owner",
      );
      expect(users.softRemove).not.toHaveBeenCalled();
      expect(users.save).not.toHaveBeenCalled();

      const target = Object.assign(new Customer(), { ...admin, role: UserRole.SUPER_ADMIN });
      users.find.mockResolvedValue([target]);
      users.findOneBy.mockResolvedValueOnce(target).mockResolvedValueOnce(null);
      await expect(service.listSuperAdmins(owner)).resolves.toMatchObject([{ id: target.id }]);
      expect(users.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: { role: UserRole.SUPER_ADMIN } }),
      );
      await expect(service.deleteSuperAdmin(owner, target.id)).resolves.toEqual({ deleted: true });
      expect(users.findOneBy).toHaveBeenCalledWith({ id: target.id, role: UserRole.SUPER_ADMIN });
      await expect(service.deleteSuperAdmin(owner, owner.id)).rejects.toThrow(
        "Super admin not found",
      );
      expect(users.softRemove).toHaveBeenCalledExactlyOnceWith(target);
    });

    it("protects platform accounts from the generic delete action", async () => {
      users.findOneBy.mockResolvedValueOnce(
        Object.assign(new Customer(), { ...admin, role: UserRole.OWNER }),
      );
      await expect(service.deleteUser(superAdmin, owner.id)).rejects.toThrow(
        "cannot be removed here",
      );
      expect(users.softRemove).not.toHaveBeenCalled();
    });
  });

  describe("rider management", () => {
    const rider = Object.assign(new Customer(), {
      id: "721da55a-e320-410e-a22a-f88fb66d6d45",
      name: "Rider Joe",
      role: UserRole.RIDER,
      outletId: "4273e96c-2887-49a5-a6d5-269f007f04f0",
      emailEncrypted: "encrypted:joe@example.com",
      phoneEncrypted: "encrypted:+2348033333333",
      status: CustomerStatus.ACTIVE,
      createdAt: new Date("2026-07-02T08:00:00.000Z"),
      updatedAt: new Date("2026-07-02T09:00:00.000Z"),
    });

    it("lists active riders", async () => {
      users.find.mockResolvedValue([rider]);
      await expect(service.listRiders(superAdmin)).resolves.toEqual([
        {
          id: rider.id,
          name: "Rider Joe",
          role: UserRole.RIDER,
          outletId: "4273e96c-2887-49a5-a6d5-269f007f04f0",
          email: "joe@example.com",
          phone: "+2348033333333",
          vehicleType: undefined,
          plateNumber: undefined,
          riderStatus: undefined,
          status: CustomerStatus.ACTIVE,
          createdAt: "2026-07-02T08:00:00.000Z",
          updatedAt: "2026-07-02T09:00:00.000Z",
        },
      ]);
    });

    it("soft-deletes riders through deleteRider path", async () => {
      users.findOneBy.mockResolvedValue(rider);
      await expect(service.deleteRider(superAdmin, rider.id)).resolves.toEqual({
        deleted: true,
      });

      expect(users.findOneBy).toHaveBeenCalledWith({ id: rider.id, role: UserRole.RIDER });
      expect(users.softRemove).toHaveBeenCalledWith(rider);
    });

    it("returns the created rider when temporary password email delivery fails", async () => {
      users.findOneBy.mockResolvedValue(null);
      emailSender.sendTemporaryPassword.mockRejectedValue(new Error("SMTP unavailable"));

      await expect(
        service.createRider(superAdmin, {
          name: "Rider Joe",
          email: "joe@example.com",
          phone: "08033333333",
          vehicleType: "Bike",
          plateNumber: "ABC-123XY",
        }),
      ).resolves.toEqual(
        expect.objectContaining({
          id: "721da55a-e320-410e-a22a-f88fb66d6d45",
          name: "Rider Joe",
          role: UserRole.RIDER,
          riderStatus: "AVAILABLE",
          temporaryPasswordEmailSent: false,
          temporaryPasswordEmailError: "SMTP unavailable",
        }),
      );
      expect(users.save).toHaveBeenCalledWith(expect.objectContaining({ role: UserRole.RIDER }));
    });
  });
});
