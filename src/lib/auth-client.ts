import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: typeof window !== "undefined" ? window.location.origin : "",
});

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  image?: string | null | undefined;
};
