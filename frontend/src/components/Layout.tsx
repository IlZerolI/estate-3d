import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, Globe, LogOut, User } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { cn } from "../lib/utils";

export function DemoNotice() {
  const { t } = useI18n();
  return (
    <div className="bg-bronze px-4 py-2 text-center text-[12px] font-medium text-ivory">
      {t("home.demoNote")}
    </div>
  );
}

export function Header() {
  const { user, logout } = useAuth();
  const { t, language, setLanguage } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const toggleLanguage = () => {
    const next = language === "bs" ? "en" : "bs";
    localStorage.setItem("estate3d_lang", next);
    setLanguage(next);
  };

  const navItems = [
    { to: "/katalog", label: t("nav.catalogue") },
    { to: "/razvoji", label: t("nav.developments") },
    { to: "/omiljeni", label: t("nav.favourites") },
    { to: "/poredjenje", label: t("nav.compare") },
  ];

  if (user && (user.role === "owner" || user.role === "agency" || user.role === "admin")) {
    navItems.push({ to: "/kontrolna-tabla", label: t("nav.dashboard") });
  }
  if (user?.role === "admin") {
    navItems.push({ to: "/uprava", label: t("nav.admin") });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ivory/95 backdrop-blur">
      <DemoNotice />
      <div className="container-x">
        <div className="flex h-[76px] items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3" aria-label="ESTATE 3D početna">
            <span className="flex h-10 w-10 items-center justify-center bg-charcoal font-serif text-lg text-ivory">E3</span>
            <span className="leading-tight">
              <span className="block font-serif text-xl leading-none tracking-wide">ESTATE 3D</span>
              <span className="mt-1 block text-[10px] uppercase tracking-[0.22em] text-stone">Bosnia &amp; Herzegovina</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Glavna navigacija">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => cn("text-sm font-medium text-ink/80 transition hover:text-bronze-dark", isActive && "text-bronze-dark")}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <button onClick={toggleLanguage} className="inline-flex items-center gap-1.5 rounded border border-line px-3 py-2 text-xs font-semibold text-stone hover:border-stone">
              <Globe size={14} /> {language === "bs" ? "BS" : "EN"}
            </button>
            {user ? (
              <div className="flex items-center gap-2">
                <Link to="/profil" className="inline-flex items-center gap-2 rounded-full border border-line py-1.5 pl-1.5 pr-4 text-sm hover:border-stone">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cream text-xs font-bold">{user.full_name.charAt(0).toUpperCase()}</span>
                  {user.full_name.split(" ")[0]}
                </Link>
                <button
                  onClick={async () => { await logout(); navigate("/"); }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line text-stone hover:border-stone"
                  aria-label={t("nav.logout")}
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/prijava" className="btn btn-ghost btn-sm">{t("nav.login")}</Link>
                <Link to="/registracija" className="btn btn-primary btn-sm">{t("nav.register")}</Link>
              </div>
            )}
          </div>

          <button className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded border border-line" onClick={() => setOpen((value) => !value)} aria-label={t("nav.menu")}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {open && (
          <nav className="flex flex-col gap-1 border-t border-line py-4 lg:hidden">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={({ isActive }) => cn("rounded px-3 py-2 text-sm font-medium hover:bg-cream", isActive && "bg-cream text-bronze-dark")}>
                {item.label}
              </NavLink>
            ))}
            <div className="mt-2 flex items-center gap-2 px-3">
              <button onClick={toggleLanguage} className="inline-flex items-center gap-2 rounded border border-line px-3 py-2 text-xs font-semibold text-stone">
                <Globe size={14} /> {language === "bs" ? "Bosnian" : "English"}
              </button>
            </div>
            {user && (
              <div className="mt-2 flex items-center justify-between px-3 py-2">
                <Link to="/profil" className="inline-flex items-center gap-2 text-sm"><User size={16} /> {user.full_name}</Link>
                <button onClick={async () => { await logout(); navigate("/"); }} className="inline-flex items-center gap-1 text-sm text-stone"><LogOut size={15} /> {t("nav.logout")}</button>
              </div>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="mt-20 bg-charcoal text-ivory/80">
      <div className="container-x py-14">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center bg-ivory font-serif text-lg text-charcoal">E3</span>
              <span className="font-serif text-xl">ESTATE 3D</span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ivory/60">
              Premium otkriće i upravljanje nekretninama u Bosni i Hercegovini. Interaktivni 3D prikazi, jasni podaci i
              profesionalna komunikacija s vlasnicima i agencijama.
            </p>
            <p className="mt-4 text-xs text-ivory/40">
              Demonstracijski projekt. Sva oglasna mjesta, vlasnici i agencije u demo bazi su fictivni.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-ivory">Prikazi</h3>
            <ul className="mt-4 space-y-2 text-sm">
              <li><Link className="hover:text-ivory" to="/katalog">Katalog nekretnina</Link></li>
              <li><Link className="hover:text-ivory" to="/razvoji">Razvoji i 3D prikazi</Link></li>
              <li><Link className="hover:text-ivory" to="/katalog?transaction_types=sale">Prodaja</Link></li>
              <li><Link className="hover:text-ivory" to="/katalog?transaction_types=rent">Najam</Link></li>
              <li><Link className="hover:text-ivory" to="/omiljeni">Omiljeni oglasi</Link></li>
              <li><Link className="hover:text-ivory" to="/poredjenje">Poređenje</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-ivory">Za vlasnike i agencije</h3>
            <ul className="mt-4 space-y-2 text-sm">
              <li><Link className="hover:text-ivory" to="/registracija">Objavite oglas</Link></li>
              <li><Link className="hover:text-ivory" to="/kontrolna-tabla">Kontrolna tabla</Link></li>
              <li><Link className="hover:text-ivory" to="/prijava">Prijava</Link></li>
              <li><Link className="hover:text-ivory" to="/uprava">Administracija</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-12 flex flex-col gap-4 border-t border-ivory/15 pt-6 text-xs text-ivory/40 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} ESTATE 3D — demo platforma.</p>
          <div className="flex flex-wrap gap-4">
            <span>Tel.: +387 33 000 000</span>
            <span>Email: demo@estate3d.test</span>
            <span>Sarajevo · Banja Luka · Mostar</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const embedded =
    location.pathname.startsWith("/razvoj/") &&
    new URLSearchParams(location.search).get("embed") === "1";

  if (embedded) return <>{children}</>;

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}