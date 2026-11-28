import { createContext, useContext, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { authClient, type AuthUser } from "@/lib/auth-client";
import { getWorkspace, type Workspace } from "@/lib/data.functions";

type WorkspaceContext = {
  user: AuthUser | null;
  data: Workspace | undefined;
  loading: boolean;
  error: Error | null;
  authOpen: boolean;
  setAuthOpen: (open: boolean) => void;
  refresh: () => Promise<void>;
  canEdit: boolean;
};

const Context = createContext<WorkspaceContext | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [authOpen, setAuthOpen] = useState(false);
  const queryClient = useQueryClient();
  const sessionState = authClient.useSession();
  const user: AuthUser | null = sessionState.data?.user
    ? {
        id: sessionState.data.user.id,
        email: sessionState.data.user.email,
        name: sessionState.data.user.name,
        image: sessionState.data.user.image,
      }
    : null;

  const fetchWorkspace = useServerFn(getWorkspace);
  const query = useQuery({
    queryKey: ["workspace", user?.id],
    queryFn: () => fetchWorkspace(),
    enabled: Boolean(user),
    retry: 1,
    staleTime: 30_000,
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["workspace"] });
  };

  return (
    <Context.Provider
      value={{
        user,
        data: query.data,
        loading: sessionState.isPending || query.isLoading,
        error: query.error,
        authOpen,
        setAuthOpen,
        refresh,
        canEdit: Boolean(query.data && query.data.membership.role !== "viewer"),
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("Workspace provider missing");
  return ctx;
}
