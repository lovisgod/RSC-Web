import { ApiProperty } from "@nestjs/swagger";

export class RegistrationDataDto {
  @ApiProperty({ example: "2abf9577-027c-4936-83a8-e004fd56a46e", format: "uuid" })
  customerId!: string;

  @ApiProperty({ enum: ["UNVERIFIED"], example: "UNVERIFIED" })
  status!: "UNVERIFIED";

  @ApiProperty({ example: 600, description: "Seconds until the phone OTP expires" })
  otpExpiresInSeconds!: number;

  @ApiProperty({ example: { phone: false, email: false } })
  verificationChannels!: { phone: boolean; email: boolean };
}

export class UserVerificationDataDto {
  @ApiProperty({ example: "2abf9577-027c-4936-83a8-e004fd56a46e", format: "uuid" })
  customerId!: string;

  @ApiProperty({ enum: ["ACTIVE"], example: "ACTIVE" })
  status!: "ACTIVE";

  @ApiProperty({ enum: ["phone", "email"], example: "phone" })
  channel!: "phone" | "email";

  @ApiProperty({ example: "2026-06-23T10:00:00.000Z", format: "date-time" })
  verifiedAt!: string;

  @ApiProperty({ example: { phone: true, email: false } })
  verificationChannels!: { phone: boolean; email: boolean };
}

export class ResendVerificationCodeDataDto {
  @ApiProperty({ example: true })
  sent!: true;

  @ApiProperty({ enum: ["phone", "email"], example: "phone" })
  channel!: "phone" | "email";

  @ApiProperty({ example: 600 })
  otpExpiresInSeconds!: number;
}

export class LoginUserDto {
  @ApiProperty({ example: "2abf9577-027c-4936-83a8-e004fd56a46e", format: "uuid" })
  id!: string;

  @ApiProperty({
    enum: ["OWNER", "SUPER_ADMIN", "CUSTOMER", "ADMIN", "KITCHEN", "RIDER"],
    example: "CUSTOMER",
  })
  role!: "OWNER" | "SUPER_ADMIN" | "CUSTOMER" | "ADMIN" | "KITCHEN" | "RIDER";

  @ApiProperty({
    example: "4273e96c-2887-49a5-a6d5-269f007f04f0",
    format: "uuid",
    nullable: true,
    description: "Set for outlet admin users; null for customers, riders, and super admins",
  })
  outletId!: string | null;
}

export class LoginDataDto {
  @ApiProperty({ type: LoginUserDto })
  user!: LoginUserDto;

  @ApiProperty({ example: 900 })
  accessTokenExpiresInSeconds!: number;

  @ApiProperty({ example: 604800 })
  refreshTokenExpiresInSeconds!: number;
}

export class LogoutDataDto {
  @ApiProperty({ example: true })
  loggedOut!: boolean;
}

export class AdminDataDto {
  @ApiProperty({ example: "2abf9577-027c-4936-83a8-e004fd56a46e", format: "uuid" })
  id!: string;

  @ApiProperty({ example: "Outlet Manager" })
  name!: string;

  @ApiProperty({ enum: ["ADMIN", "KITCHEN"], example: "ADMIN" })
  role!: "ADMIN" | "KITCHEN";

  @ApiProperty({ format: "uuid" })
  outletId!: string;

  @ApiProperty({
    description: "System-generated temporary password for first login",
    example: "e9FPuxWz3zRaAa1",
  })
  temporaryPassword!: string;
}

export class RegistrationResponseDto {
  @ApiProperty({ type: RegistrationDataDto })
  data!: RegistrationDataDto;

  @ApiProperty({ example: "Customer registered; verification code sent" })
  message!: string;

  @ApiProperty({ example: 201 })
  status!: number;
}

export class UserVerificationResponseDto {
  @ApiProperty({ type: UserVerificationDataDto })
  data!: UserVerificationDataDto;

  @ApiProperty({ example: "User verified successfully" })
  message!: string;

  @ApiProperty({ example: 200 })
  status!: number;
}

export class ResendVerificationCodeResponseDto {
  @ApiProperty({ type: ResendVerificationCodeDataDto })
  data!: ResendVerificationCodeDataDto;

  @ApiProperty({ example: "Verification code resent" })
  message!: string;

  @ApiProperty({ example: 200 })
  status!: number;
}

export class LoginResponseDto {
  @ApiProperty({ type: LoginDataDto })
  data!: LoginDataDto;

  @ApiProperty({ example: "Login successful" })
  message!: string;

  @ApiProperty({ example: 200 })
  status!: number;
}

export class LogoutResponseDto {
  @ApiProperty({ type: LogoutDataDto })
  data!: LogoutDataDto;

  @ApiProperty({ example: "Logged out successfully" })
  message!: string;

  @ApiProperty({ example: 200 })
  status!: number;
}

export class AdminResponseDto {
  @ApiProperty({ type: AdminDataDto })
  data!: AdminDataDto;

  @ApiProperty({ example: "Admin created successfully" })
  message!: string;

  @ApiProperty({ example: 201 })
  status!: number;
}
