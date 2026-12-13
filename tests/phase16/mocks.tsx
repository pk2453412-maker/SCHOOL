import "@testing-library/jest-dom/vitest";
import React, { createContext, useContext, useState, type ReactNode } from "react";

// Real lightweight accessible HTML substitutes for UI primitives in jsdom when apps/web node_modules isn't present
const DialogCtx = createContext<{ open: boolean; setOpen: (v: boolean) => void }>({
  open: false,
  setOpen: () => undefined,
});

export function Dialog({
  open: controlledOpen,
  onOpenChange,
  children,
}: {
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
  children: ReactNode;
}) {
  const [uncontrolled, setUncontrolled] = useState(false);
  const open = controlledOpen ?? uncontrolled;
  const setOpen = (next: boolean) => {
    setUncontrolled(next);
    onOpenChange?.(next);
  };
  return <DialogCtx.Provider value={{ open, setOpen }}>{children}</DialogCtx.Provider>;
}

export function DialogTrigger({
  asChild,
  children,
}: {
  asChild?: boolean;
  children: React.ReactElement<{ onClick?: () => void }>;
}) {
  const { setOpen } = useContext(DialogCtx);
  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children, { onClick: () => setOpen(true) });
  }
  return <button type="button" onClick={() => setOpen(true)}>{children}</button>;
}

export function DialogContent({ children, className }: { children: ReactNode; className?: string }) {
  const { open, setOpen } = useContext(DialogCtx);
  if (!open) return null;
  return (
    <div role="dialog" className={className}>
      <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="sr-only">
        Close
      </button>
      {children}
    </div>
  );
}

export const DialogHeader = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={className}>{children}</div>
);
export const DialogFooter = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={className}>{children}</div>
);
export const DialogTitle = ({ children, className }: { children: ReactNode; className?: string }) => (
  <h2 className={className}>{children}</h2>
);
export const DialogDescription = ({ children, className }: { children: ReactNode; className?: string }) => (
  <p className={className}>{children}</p>
);

export const Popover = Dialog;
export const PopoverTrigger = DialogTrigger;
export function PopoverContent({ children, className }: { children: ReactNode; className?: string }) {
  const { open } = useContext(DialogCtx);
  if (!open) return null;
  return <div className={className}>{children}</div>;
}

export function Sheet({
  open = false,
  onOpenChange,
  children,
}: {
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <DialogCtx.Provider value={{ open, setOpen: onOpenChange ?? (() => undefined) }}>
      {children}
    </DialogCtx.Provider>
  );
}
export function SheetContent({ children, className }: { children: ReactNode; side?: string; className?: string }) {
  const { open } = useContext(DialogCtx);
  if (!open) return null;
  return <div role="dialog" className={className}>{children}</div>;
}
export const SheetTitle = DialogTitle;
export const SheetDescription = DialogDescription;

export const Badge = ({ children, className }: { children: ReactNode; variant?: string; className?: string }) => (
  <span className={className}>{children}</span>
);
export const Button = ({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string; size?: string }) => (
  <button className={className} {...props}>{children}</button>
);
export const Card = ({ children, className }: { children: ReactNode; className?: string }) => (
  <section className={className}>{children}</section>
);
export const CardHeader = ({ children, className }: { children: ReactNode; className?: string }) => (
  <header className={className}>{children}</header>
);
export const CardTitle = ({ children, className }: { children: ReactNode; className?: string }) => (
  <h3 className={className}>{children}</h3>
);
export const CardContent = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={className}>{children}</div>
);
export const Input = (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />;
export const Label = ({ children, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label {...props}>{children}</label>
);
export const NativeSelect = ({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...props}>{children}</select>
);
export const Progress = ({ value = 0, ...props }: { value?: number; "aria-label"?: string }) => (
  <div role="progressbar" aria-valuenow={value} {...props} />
);
export const Switch = ({ checked = false, onCheckedChange }: { checked?: boolean; onCheckedChange?: (v: boolean) => void }) => (
  <input type="checkbox" checked={checked} onChange={(e) => onCheckedChange?.(e.currentTarget.checked)} />
);
export const ThemeToggle = () => <button type="button" aria-label="Toggle theme">Theme</button>;
export const PageContainer = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={className}>{children}</div>
);
export const PageHeader = ({ title, description }: { title: string; description?: string }) => (
  <div>
    <h1>{title}</h1>
    {description && <p>{description}</p>}
  </div>
);
export const EmptyState = ({ title, description }: { title: string; description?: string }) => (
  <div>
    <p>{title}</p>
    {description && <p>{description}</p>}
  </div>
);
export const AccessDeniedState = () => <div role="alert">Access Denied</div>;
export const NotFoundState = () => <div>Not Found</div>;
export const AreaChartWidget = ({ label, data }: { label: string; data: unknown[] }) => (
  <div role="img" aria-label={label}>AreaChart({data.length})</div>
);
export const BarChartWidget = ({ label, data }: { label: string; data: unknown[] }) => (
  <div role="img" aria-label={label}>BarChart({data.length})</div>
);
export const DonutChartWidget = ({ label, data }: { label: string; data: unknown[] }) => (
  <div role="img" aria-label={label}>DonutChart({data.length})</div>
);
export const LineChartWidget = ({ label, data }: { label: string; data: unknown[] }) => (
  <div role="img" aria-label={label}>LineChart({data.length})</div>
);
export type NavigationIcon = string;

// Next.js & TanStack Query test adapters
export default function MockNextLink({
  href,
  children,
  ...rest
}: {
  href: string;
  children: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return <a href={href} {...rest}>{children}</a>;
}

export const useQueryClient = () => ({
  clear: () => undefined,
  invalidateQueries: () => undefined,
});

export const usePathname = () => "/portal/dashboard";
export const useRouter = () => ({
  push: () => undefined,
  refresh: () => undefined,
  replace: () => undefined,
});
export const notFound = () => {
  throw new Error("NEXT_NOT_FOUND");
};
