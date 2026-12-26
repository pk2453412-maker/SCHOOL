import { MessageCircle, Phone } from "lucide-react";

export function SalesContact({ phone }: { phone: string | null }) {
  const digits = phone?.replace(/\D/g, "") ?? "";
  if (digits.length < 7 || digits.length > 15) return null;
  const number = digits.length === 10 && !phone?.startsWith("+") ? "91" + digits : digits;
  return <span className="inline-flex flex-wrap gap-2 text-xs font-medium">
    <a className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 text-primary hover:bg-muted" href={"tel:" + (phone?.startsWith("+") ? "+" : "") + digits}><Phone size={14} />Call</a>
    <a className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-500/10 px-3 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300" href={"https://wa.me/" + number} target="_blank" rel="noreferrer"><MessageCircle size={14} />WhatsApp</a>
  </span>;
}
