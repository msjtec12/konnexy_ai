import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, KeyRound } from "lucide-react";
import { toast } from "sonner";

import { PageHeading, pageHead } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/reset-password")({
  validateSearch: (search: Record<string, unknown>): { token?: string } =>
    typeof search["token"] === "string" ? { token: search["token"] } : {},
  head: () =>
    pageHead("Redefinir senha", "Redefina sua senha de acesso à Konnexy com segurança."),
  component: ResetPassword,
});

function ResetPassword() {
  const { token } = Route.useSearch();
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!token) return;
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("confirm") ?? "")) {
      toast.error("As senhas devem ser iguais.");
      return;
    }

    setBusy(true);
    const result = await authClient.resetPassword({
      newPassword: password,
      token,
    });
    setBusy(false);

    if (result.error) {
      toast.error("Link inválido ou expirado. Solicite uma nova recuperação.");
    } else {
      setComplete(true);
      toast.success("Sua senha foi redefinida.");
    }
  };

  return (
    <>
      <PageHeading title="Redefinir senha" description="Escolha uma nova senha para sua conta." />
      <section className="panel max-w-lg p-6">
        {complete ? (
          <div className="flex items-center gap-3 text-success">
            <Check />
            Sua senha foi redefinida com sucesso.
          </div>
        ) : !token ? (
          <p className="text-sm text-muted-foreground">
            Abra o link de recuperação enviado ao seu e-mail. Caso tenha expirado, solicite outro em
            Entrar → Esqueci minha senha.
          </p>
        ) : (
          <form onSubmit={submit} className="grid gap-5">
            <div className="field">
              <label htmlFor="recovery-password">Nova senha</label>
              <input
                id="recovery-password"
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
              />
            </div>
            <div className="field">
              <label htmlFor="recovery-confirm">Confirmar nova senha</label>
              <input
                id="recovery-confirm"
                name="confirm"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
              />
            </div>
            <Button disabled={busy} type="submit">
              <KeyRound />
              Salvar nova senha
            </Button>
          </form>
        )}
      </section>
    </>
  );
}
