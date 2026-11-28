import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";

import { getDb, schema } from "@/db";
import { getServerEnv, requireAuthSecret } from "@/lib/env.server";
import type { MemberRole } from "@/lib/authorization";

export interface ActiveMembership {
  id: string;
  organizationId: string;
  userId: string;
  role: MemberRole;
}

export async function ensureUserWorkspace(
  userId: string,
  displayName: string,
): Promise<ActiveMembership> {
  const db = getDb();

  return db.transaction(async (tx) => {
    await tx
      .insert(schema.profiles)
      .values({
        id: userId,
        displayName: displayName.trim(),
      })
      .onConflictDoNothing();

    const existing = await tx
      .select()
      .from(schema.organizationMembers)
      .where(eq(schema.organizationMembers.userId, userId))
      .limit(1);

    const current = existing[0];
    if (current) {
      return {
        id: current.id,
        organizationId: current.organizationId,
        userId: current.userId,
        role: current.role,
      };
    }

    const [org] = await tx
      .insert(schema.organizations)
      .values({ name: "Meu espaço de trabalho" })
      .returning();

    if (!org) {
      throw new Error("Não foi possível criar o espaço de trabalho inicial.");
    }

    const [member] = await tx
      .insert(schema.organizationMembers)
      .values({
        organizationId: org.id,
        userId,
        role: "admin",
      })
      .returning();

    if (!member) {
      throw new Error("Não foi possível vincular o usuário ao espaço de trabalho.");
    }

    return {
      id: member.id,
      organizationId: member.organizationId,
      userId: member.userId,
      role: member.role,
    };
  });
}

export async function resolveActiveMembership(
  userId: string,
  displayName: string,
): Promise<ActiveMembership> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.organizationMembers)
    .where(eq(schema.organizationMembers.userId, userId))
    .limit(1);

  const membership = rows[0];
  if (membership) {
    return {
      id: membership.id,
      organizationId: membership.organizationId,
      userId: membership.userId,
      role: membership.role,
    };
  }

  return ensureUserWorkspace(userId, displayName);
}

function createAuthInstance() {
  const env = getServerEnv();
  const trustedOrigins = env.AUTH_TRUSTED_ORIGINS
    ? env.AUTH_TRUSTED_ORIGINS.split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
    : [env.APP_URL];

  const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

  return betterAuth({
    secret: requireAuthSecret(),
    baseURL: env.APP_URL,
    trustedOrigins,
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    ...(googleEnabled
      ? {
          socialProviders: {
            google: {
              clientId: env.GOOGLE_CLIENT_ID!,
              clientSecret: env.GOOGLE_CLIENT_SECRET!,
            },
          },
        }
      : {}),
    databaseHooks: {
      user: {
        create: {
          after: async (createdUser) => {
            await ensureUserWorkspace(createdUser.id, createdUser.name);
          },
        },
      },
    },
  });
}

let authInstance: ReturnType<typeof createAuthInstance> | undefined;

export function getAuth() {
  if (!authInstance) {
    authInstance = createAuthInstance();
  }
  return authInstance;
}
