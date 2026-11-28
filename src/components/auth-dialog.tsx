import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, LoaderCircle, LockKeyhole } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";
import { getIntegrationStatus } from "@/lib/data.functions";
import { useWorkspace } from "./workspace-provider";

export function AuthDialog() {
  const { authOpen, setAuthOpen } = useWorkspace();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const queryClient = useQueryClient();
  const fetchIntegrations = useServerFn(getIntegrationStatus);
  const integrations = useQuery({
    queryKey: ["integration-status"],
    queryFn: () => fetchIntegrations(),
    staleTime: 60_000,
  });

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setNotice("");
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();

    try {
      if (mode === "forgot") {
        const result = await authClient.requestPasswordReset({
          email,
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (result.error) throw new Error(result.error.message);
        setNotice(
          "Se houver uma conta com este e-mail, você receberá um link para redefinir a senha.",
        );
      } else if (mode === "signup") {
        const result = await authClient.signUp.email({
          email,
          password,
          name,
        });
        if (result.error) throw new Error(result.error.message);
        await queryClient.invalidateQueries({ queryKey: ["workspace"] });
        setAuthOpen(false);
        toast.success("Espaço de trabalho criado com sucesso.");
      } else {
        const result = await authClient.signIn.email({
          email,
          password,
        });
        if (result.error) throw new Error(result.error.message);
        await queryClient.invalidateQueries({ queryKey: ["workspace"] });
        setAuthOpen(false);
        toast.success("Bem-vindo à Konnexy.");
      }
    } catch {
      toast.error(
        mode === "login"
          ? "Não foi possível entrar. Verifique seu e-mail e senha."
          : "Não foi possível concluir. Verifique os dados e tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  };

  const signInWithGoogle = async () => {
    setBusy(true);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/",
      });
      if (result.error) throw new Error(result.error.message);
    } catch {
      toast.error("Login com Google não está disponível ou não pôde ser concluído.");
    } finally {
      setBusy(false);
    }
  };

  const googleEnabled = integrations.data?.googleOAuth === true;

  return (
    <Dialog open={authOpen} onOpenChange={setAuthOpen}>
      <DialogContent className="company-dialog max-w-sm">
        <div className="stat-icon">
          <LockKeyhole size={18} />
        </div>
        <DialogTitle>
          {mode === "signup"
            ? "Crie seu espaço de trabalho"
            : mode === "forgot"
              ? "Recuperar sua senha"
              : "Bem-vindo à Konnexy"}
        </DialogTitle>
        <DialogDescription>
          {mode === "signup"
            ? "Comece a transformar evidências em oportunidades."
            : "Acesse suas empresas, auditorias e propostas."}
        </DialogDescription>
        {notice ? (
          <div className="rounded-md bg-success-soft p-4 text-sm text-success">{notice}</div>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            {mode === "signup" && (
              <div className="field">
                <label htmlFor="auth-name">Seu nome</label>
                <input id="auth-name" name="name" required minLength={2} autoComplete="name" />
              </div>
            )}
            <div className="field">
              <label htmlFor="auth-email">E-mail</label>
              <input
                id="auth-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="voce@empresa.com.br"
              />
            </div>
            {mode !== "forgot" && (
              <div className="field">
                <label htmlFor="auth-password">Senha</label>
                <input
                  id="auth-password"
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                />
              </div>
            )}
            <Button disabled={busy} type="submit">
              {busy ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
              {mode === "signup"
                ? "Criar conta"
                : mode === "forgot"
                  ? "Enviar link de recuperação"
                  : "Entrar no meu espaço"}
            </Button>
          </form>
        )}
        {mode === "login" && !notice && (
          <>
            <Button variant="link" size="sm" onClick={() => setMode("forgot")}>
              Esqueci minha senha
            </Button>
            {googleEnabled && (
              <>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <div className="h-px flex-1 bg-border" />
                  ou continue com
                  <div className="h-px flex-1 bg-border" />
                </div>
                <Button variant="outline" disabled={busy} onClick={signInWithGoogle}>
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  Continuar com Google
                </Button>
              </>
            )}
          </>
        )}
        <Button
          variant="link"
          size="sm"
          onClick={() => {
            setNotice("");
            setMode(mode === "login" ? "signup" : "login");
          }}
        >
          {mode === "login" ? "Ainda não tem conta? Cadastre-se" : "Voltar para entrar"}
        </Button>
        <p className="text-center text-[10px] leading-relaxed text-muted-foreground">
          Seus dados são privados e isolados por organização.
        </p>
      </DialogContent>
    </Dialog>
  );
}
