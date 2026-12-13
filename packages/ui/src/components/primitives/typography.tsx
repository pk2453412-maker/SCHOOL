import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/cn";

type TypographyProps = HTMLAttributes<HTMLElement> & { children: ReactNode };

export function PageTitle({ className, ...props }: TypographyProps) {
  return <h1 className={cn("text-2xl font-semibold leading-8 tracking-tight text-foreground sm:text-[1.75rem]", className)} {...props} />;
}

export function SectionTitle({ className, ...props }: TypographyProps) {
  return <h2 className={cn("text-lg font-semibold leading-6 tracking-tight text-foreground", className)} {...props} />;
}

export function CardTitle({ className, ...props }: TypographyProps) {
  return <h3 className={cn("text-sm font-semibold leading-5 text-foreground", className)} {...props} />;
}

export function BodyText({ className, ...props }: TypographyProps) {
  return <p className={cn("text-sm leading-6 text-foreground", className)} {...props} />;
}

export function SecondaryText({ className, ...props }: TypographyProps) {
  return <p className={cn("text-sm leading-5 text-muted-foreground", className)} {...props} />;
}

export function SmallText({ className, ...props }: TypographyProps) {
  return <p className={cn("text-xs leading-5 text-muted-foreground", className)} {...props} />;
}

export function FormLabelText({ className, ...props }: TypographyProps) {
  return <span className={cn("text-sm font-medium leading-none text-foreground", className)} {...props} />;
}

export function HelpText({ className, ...props }: TypographyProps) {
  return <p className={cn("text-xs leading-5 text-muted-foreground", className)} {...props} />;
}

export function ErrorText({ className, ...props }: TypographyProps) {
  return <p role="alert" className={cn("text-xs leading-5 text-destructive", className)} {...props} />;
}

export function NumericText({ className, ...props }: TypographyProps) {
  return <span className={cn("tabular-nums tracking-tight", className)} {...props} />;
}

export function CodeText({ className, ...props }: TypographyProps) {
  return <code className={cn("rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]", className)} {...props} />;
}
