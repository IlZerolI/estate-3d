import { Link } from "react-router-dom";
import { useI18n } from "../lib/i18n";
import { Button } from "../components/ui";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="container-x flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="font-serif text-7xl text-bronze">404</p>
      <h1 className="mt-4 text-3xl">Stranica nije pronađena</h1>
      <p className="mt-2 max-w-md text-stone">Provjerite adresu ili se vratite u katalog.</p>
      <div className="mt-6 flex gap-3">
        <Link to="/katalog" className="btn btn-primary">Katalog</Link>
        <Link to="/" className="btn btn-ghost">Početna</Link>
      </div>
    </div>
  );
}