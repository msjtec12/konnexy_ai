export type MemberRole = "admin" | "analyst" | "viewer";

export interface ActorContext {
  userId: string;
  organizationId: string;
  role: MemberRole;
}

export function canRoleEdit(role: MemberRole): boolean {
  return role === "admin" || role === "analyst";
}

export function assertCanEdit(actor: Pick<ActorContext, "role">): void {
  if (!canRoleEdit(actor.role)) {
    throw new Error("Permissão insuficiente para alterar dados desta organização.");
  }
}

export function assertSameOrganization(
  recordOrganizationId: string | null | undefined,
  actorOrganizationId: string,
): void {
  if (!recordOrganizationId || recordOrganizationId !== actorOrganizationId) {
    throw new Error("Registro não encontrado ou sem permissão de acesso.");
  }
}
