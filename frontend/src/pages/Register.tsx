import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { Button, Field, Input } from "../components/ui";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
    role: "buyer",
    agency_name: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const update = (key: string, value: string) => setForm((value) => ({ ...value, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const result = await register({
        full_name: form.full_name,
        email: form.email,
        phone: form.phone || null,
        password: form.password,
        role: form.role,
        agency_name: form.role === "agency" ? form.agency_name : null,
      });
      if (result.devMode) {
        setNotice("Registracija je zaprimljena. Ako je potvrda e-pošte omogućena, provjerite inbox.");
      } else {
        navigate("/katalog", { replace: true });
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container-x py-14 md:py-20">
      <div className="mx-auto max-w-xl">
        <div className="card p-8">
          <h1 className="text-3xl">{t("auth.registerTitle")}</h1>
          <p className="mt-2 text-sm text-stone">Kupac može tražiti ogled i čuvati oglase; vlasnik ili agencija može upravljati oglasima.</p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("auth.fullName")}>
                <Input value={form.full_name} onChange={(event) => update("full_name", event.target.value)} required minLength={2} />
              </Field>
              <Field label={t("auth.email")}>
                <Input type="email" value={form.email} onChange={(event) => update("email", event.target.value)} required autoComplete="email" />
              </Field>
              <Field label={t("auth.phone")} hint={t("common.optional")}>
                <Input value={form.phone} onChange={(event) => update("phone", event.target.value)} />
              </Field>
              <Field label={t("auth.password")}>
                <Input type="password" value={form.password} onChange={(event) => update("password", event.target.value)} required minLength={8} autoComplete="new-password" />
              </Field>
            </div>

            <label className="field">
              <span>{t("auth.role")}</span>
              <select className="select" value={form.role} onChange={(event) => update("role", event.target.value)}>
                <option value="buyer">{t("auth.roleBuyer")}</option>
                <option value="owner">{t("auth.roleOwner")}</option>
                <option value="agency">{t("auth.roleAgency")}</option>
              </select>
            </label>

            {form.role === "agency" && (
              <Field label={t("auth.agencyName")}>
                <Input value={form.agency_name} onChange={(event) => update("agency_name", event.target.value)} required />
              </Field>
            )}

            {error && <p className="rounded bg-[#f8ece9] p-3 text-sm text-[#6b3d36]">{error}</p>}
            {notice && <p className="rounded bg-cream p-3 text-sm">{notice}</p>}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t("common.loading") : t("auth.createAccount")}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-stone">
            {t("auth.haveAccount")}{" "}
            <Link to="/prijava" className="font-semibold text-bronze-dark hover:underline">{t("auth.signIn")}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}