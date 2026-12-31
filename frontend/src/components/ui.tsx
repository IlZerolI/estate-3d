import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import { X } from "lucide-react";
import { useI18n } from "../lib/i18n";
import { formatBAM, formatEUR, statusLabel, statusTone } from "../lib/utils";

type ButtonVariant = "primary" | "bronze" | "ghost" | "light" | "outlineLight" | "danger";
type ButtonSize = "sm" | "md";

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  const styles: Record<ButtonVariant, string> = {
    primary: "btn btn-primary",
    bronze: "btn btn-bronze",
    ghost: "btn btn-ghost",
    light: "btn btn-light",
    outlineLight: "btn btn-outline-light",
    danger: "btn btn-ghost !text-[#9b4a3f]",
  };
  const sizes: Record<ButtonSize, string> = { sm: "btn-sm", md: "" };
  return (
    <button className={`${styles[variant]} ${sizes[size]} ${className ?? ""}`} {...props}>
      {children}
    </button>
  );
}

export function Badge({ tone = "badge-soft", children }: { tone?: string; children: ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTone(status)}>{statusLabel(status)}</Badge>;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  width = "max-w-2xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  width?: string;
}) {
  const { t } = useI18n();
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/55 p-4 backdrop-blur-sm">
      <div className={`card w-full ${width} max-h-[90vh] overflow-y-auto`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="flex items-start justify-between gap-6 border-b border-line px-6 py-5">
          <div>
            <h2 className="text-2xl">{title}</h2>
            {description && <p className="mt-1 text-sm text-stone">{description}</p>}
          </div>
          <button onClick={onClose} className="rounded p-2 text-stone hover:bg-cream" aria-label={t("nav.close")}>
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-6">{children}</div>
      </div>
    </div>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return <span className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} aria-label="loading" />;
}

export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return <div className={`skeleton rounded ${className}`} />;
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-line bg-white/60 px-6 py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-cream text-bronze">✦</div>
      <h3 className="text-xl">{title}</h3>
      {text && <p className="mt-2 max-w-md text-sm text-stone">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="rounded-md border border-[#d9b9b3] bg-[#f8ece9] px-6 py-10 text-center">
      <h3 className="text-lg">{t("common.error")}</h3>
      {message && <p className="mt-2 text-sm text-[#6b3d36]">{message}</p>}
      {onRetry && (
        <button className="btn btn-ghost mt-5" onClick={onRetry}>
          {t("common.retry")}
        </button>
      )}
    </div>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {error ? <span className="text-xs text-[#9b4a3f]">{error}</span> : hint ? <span className="text-xs text-stone">{hint}</span> : null}
    </div>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement> & { error?: boolean }) {
  const { className, ...rest } = props;
  return <input className={`input ${className ?? ""}`} {...rest} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }) {
  const { className, children, ...rest } = props;
  return (
    <select className={`select ${className ?? ""}`} {...rest}>
      {children}
    </select>
  );
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className="textarea" {...props} />;
}

export function Price({
  value,
  currency = "BAM",
  eur,
  exchangeRate,
}: {
  value: number;
  currency?: string;
  eur?: number | null;
  exchangeRate?: number | null;
}) {
  const eurValue = eur ?? (exchangeRate ? value * exchangeRate : null);
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-serif text-2xl leading-tight">{formatBAM(value)}</span>
      {eurValue ? <span className="text-sm text-stone">{formatEUR(eurValue)}</span> : null}
      {currency === "EUR" && <span className="text-xs text-stone">EUR</span>}
    </div>
  );
}

export function StatsCard({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="card p-5">
      <p className="eyebrow">{label}</p>
      <p className="mt-2 font-serif text-3xl">{value}</p>
      {note && <p className="mt-1 text-xs text-stone">{note}</p>}
    </div>
  );
}

export function SectionHeading({ eyebrow, title, text, action }: { eyebrow?: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="mt-2 text-3xl md:text-4xl">{title}</h2>
        {text && <p className="mt-2 max-w-2xl text-stone">{text}</p>}
      </div>
      {action}
    </div>
  );
}