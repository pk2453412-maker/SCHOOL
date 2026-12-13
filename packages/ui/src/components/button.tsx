"use client";

import { Slot } from "@radix-ui/react-slot";
import { LoaderCircle } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "../lib/cn";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive"
  | "danger"
  | "link"
  | "success"
  | "default";
export type ButtonSize = "sm" | "default" | "lg" | "icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  fullWidth?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:brightness-95",
  default: "bg-primary text-primary-foreground hover:brightness-95",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/75",
  outline: "border border-input bg-card text-foreground hover:bg-muted",
  ghost: "text-foreground hover:bg-muted",
  destructive: "bg-destructive text-destructive-foreground hover:brightness-95",
  danger: "bg-destructive text-destructive-foreground hover:brightness-95",
  link: "h-auto p-0 text-primary underline-offset-4 hover:underline",
  success: "bg-success text-success-foreground hover:brightness-95",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs",
  default: "h-9 px-3.5",
  lg: "h-11 px-5",
  icon: "size-9",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "default",
      asChild = false,
      loading = false,
      loadingLabel = "Loading",
      fullWidth = false,
      leadingIcon,
      trailingIcon,
      disabled,
      children,
      type,
      ...props
    },
    ref,
  ) => {
    const classes = cn(
      "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-[background-color,color,box-shadow] duration-[var(--motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
      variants[variant],
      sizes[size],
      fullWidth && "w-full",
      className,
    );

    const Component = asChild ? Slot : "button";
    const content = asChild ? (
      children
    ) : (
      <>
        {loading ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" size={16} />
        ) : (
          leadingIcon
        )}
        {loading ? <span>{loadingLabel}</span> : children}
        {!loading && trailingIcon}
      </>
    );

    return (
      <Component
        ref={ref}
        className={classes}
        aria-busy={loading || undefined}
        aria-disabled={asChild && (disabled || loading) ? true : undefined}
        disabled={asChild ? undefined : disabled || loading}
        type={asChild ? undefined : (type ?? "button")}
        {...props}
      >
        {content}
      </Component>
    );
  },
);

Button.displayName = "Button";

export function IconButton({
  label,
  icon,
  ...props
}: Omit<ButtonProps, "children" | "aria-label"> & {
  label: string;
  icon: ReactNode;
}) {
  return (
    <Button size="icon" aria-label={label} {...props}>
      {icon}
    </Button>
  );
}
