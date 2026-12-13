import "@testing-library/jest-dom/vitest";
import React from "react";
export * from "../phase16/mocks";
import MockNextLink from "../phase16/mocks";
export default MockNextLink;

export const Checkbox = ({
  checked = false,
  onCheckedChange,
  ...rest
}: {
  checked?: boolean;
  onCheckedChange?: (v: boolean) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "checked" | "onChange">) => (
  <input
    type="checkbox"
    checked={checked}
    onChange={(e) => onCheckedChange?.(e.currentTarget.checked)}
    {...rest}
  />
);

export const Textarea = (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...props} />;

export const InlineAlert = ({
  title,
  message,
}: {
  variant?: string;
  title?: string;
  message: string;
}) => (
  <div role="status">
    {title ? <strong>{title}: </strong> : null}
    <span>{message}</span>
  </div>
);

export const Avatar = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <span className={className}>{children}</span>
);
export const AvatarImage = ({ src, alt }: { src?: string; alt?: string }) => (
  src ? <img src={src} alt={alt ?? ""} /> : null
);
export const AvatarFallback = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <span className={className}>{children}</span>
);
