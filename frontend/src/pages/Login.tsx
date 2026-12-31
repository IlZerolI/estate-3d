import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { KeyRound, ShieldCheck } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { Button, Field, Input } from "../components/ui";

export default function Login() {
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("buyer@estate3d.com");
  const [password, setPassword] = useState("Demo1234!");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState(email);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from ?? "/katalog";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const sendForgot = async (event: FormEvent) => {
    event.preventDefault();
    setForgotMessage(null);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL ?? "http://localhost:8000"}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await response.json().catch(() => ({}));
      if (data.detail?.dev_token) setForgotMessage(`Development token: ${data.detail.dev_token}`);
      else setForgotMessage(data.message ?? "Ako profil postoji, link je poslan.");
    } catch {
      setForgotMessage("Zahtjev nije uspio.");
    }
  };

  return (
    <div className="container-x py-14 md:py-20">
      <div className="mx-auto max-w-md">
        <div className="card p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-charcoal text-ivory"><KeyRound size={20} /></span>
            <div>
              <h1 className="text-2xl">{t("auth.loginTitle")}</h1>
              <p className="text-sm text-stone">Prijava za kupce, vlasnike i agencije.</p>
            </div>
          </div>

          {forgot ? (
            <form onSubmit={sendForgot} className="mt-6 space-y-3">
              <Field label={t("auth.email")}>
                <Input type="email" value={forgotEmail} onChange={(event) => setForgotEmail(event.target.value)} required />
              </Field>
              {forgotMessage && <p className="rounded bg-cream p-3 text-sm">{forgotMessage}</p>}
              <Button type="submit" className="w-full">{t("auth.sendReset")}</Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => setForgot(false)}>Nazad</Button>
            </form>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <Field label={t("auth.email")}>
                <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
              </Field>
              <Field label={t("auth.password")}>
                <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" />
              </Field>
              {error && <p className="rounded bg-[#f8ece9] p-3 text-sm text-[#6b3d36]">{error}</p>}
              <div className="flex items-center justify-between text-sm">
                <button type="button" onClick={() => setForgot(true)} className="text-bronze-dark hover:underline">{t("auth.forgot")}</button>
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? t("common.loading") : t("auth.signIn")}
              </Button>
            </form>
          )}

          <div className="mt-6 rounded-md bg-cream p-4 text-xs text-stone">
            <p className="font-semibold text-ink">Demo pristupi</p>
            <p className="mt-1">Kupac: buyer@estate3d.com / Demo1234!</p>
            <p>Vlasnik: owner@estate3d.com / Demo1234!</p>
            <p>Agencija: agency@estate3d.com / Demo1234!</p>
            <p>Admin: admin@estate3d.com / Admin1234!</p>
          </div>

          <p className="mt-6 text-center text-sm text-stone">
            {t("auth.noAccount")}{" "}
            <Link to="/registracija" className="font-semibold text-bronze-dark hover:underline">{t("auth.createAccount")}</Link>
          </p>
        </div>
        <p className="mt-4 text-center text-xs text-stone">
          <ShieldCheck size={14} className="mr-1 inline" /> Demonstracijski podaci — nisu za stvarne transakcije.
        </p>
      </div>
    </div>
  );
}