import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

export const requireAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const request = getRequest();
  if (!request?.headers) {
    throw new Error("Não autorizado: cabeçalhos de requisição ausentes.");
  }

  const { getAuth, resolveActiveMembership } = await import("./auth.server");
  const session = await getAuth().api.getSession({
    headers: request.headers,
  });

  if (!session?.user) {
    throw new Error("Não autorizado: entre na sua conta para continuar.");
  }

  const membership = await resolveActiveMembership(session.user.id, session.user.name);

  return next({
    context: {
      userId: session.user.id,
      userEmail: session.user.email,
      userName: session.user.name,
      organizationId: membership.organizationId,
      role: membership.role,
      membership,
    },
  });
});
