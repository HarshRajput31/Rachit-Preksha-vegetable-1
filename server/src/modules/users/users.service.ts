import type { Prisma, Role, User } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { notFound } from "../../utils/errors.js";
import { auditService } from "../../services/audit-service.js";
import { toPublicUser, type PublicUser } from "../auth/auth.service.js";
import type { AssignRoleInput, ListUsersQuery, UpdateProfileInput } from "./users.schemas.js";

/**
 * Users / profile service.
 *
 * Implements self-service profile read/update plus the admin-only user listing
 * and role assignment. Role changes are recorded in the AuditLog via the
 * shared `auditService` (Task 8.2).
 */

/** Returns the authenticated user's own profile. */
export async function getMe(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound("User not found");
  return toPublicUser(user);
}

/**
 * Updates the authenticated user's profile. The required phone number is
 * enforced by the request schema, so a missing phone is rejected with 400
 * before this runs.
 */
export async function updateMe(
  userId: string,
  input: UpdateProfileInput,
): Promise<PublicUser> {
  const data: Prisma.UserUpdateInput = { phone: input.phone };
  if (input.fullName !== undefined) data.fullName = input.fullName;
  if (input.address !== undefined) data.address = input.address;
  if (input.altPhone !== undefined) data.altPhone = input.altPhone;

  const user = await prisma.user.update({ where: { id: userId }, data });
  return toPublicUser(user);
}

/**
 * Lists users (admin). Optionally filters by exact role and/or a
 * case-insensitive search across full name and email.
 */
export async function listUsers(query: ListUsersQuery): Promise<PublicUser[]> {
  const where: Prisma.UserWhereInput = {};
  if (query.role) where.role = query.role;
  if (query.search) {
    where.OR = [
      { fullName: { contains: query.search, mode: "insensitive" } },
      { email: { contains: query.search, mode: "insensitive" } },
    ];
  }

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });
  return users.map(toPublicUser);
}

/**
 * Assigns or removes the Admin role for a user (admin). Records an AuditLog
 * entry describing the role change. Returns the updated public user.
 */
export async function setRole(
  actorId: string,
  targetUserId: string,
  input: AssignRoleInput,
): Promise<PublicUser> {
  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) throw notFound("User not found");

  const previousRole: Role = target.role;
  const updated: User = await prisma.user.update({
    where: { id: targetUserId },
    data: { role: input.role },
  });

  // Record the role change through the shared audit service (Task 8.2).
  await auditService.record({
    actorId,
    action: "UPDATE",
    entity: "User",
    entityId: updated.id,
    metadata: { field: "role", from: previousRole, to: updated.role },
  });

  return toPublicUser(updated);
}
