"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from "react";
import { cn } from "../../lib/cn";

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;

export const SheetContent = forwardRef<
  ElementRef<typeof DialogPrimitive.Content>,
  ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    side?: "left" | "right" | "top" | "bottom";
    hideClose?: boolean;
  }
>(({ className, children, side = "right", hideClose = false, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 z-[var(--z-overlay)] bg-black/45 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed z-[var(--z-overlay)] flex max-h-[100dvh] flex-col overflow-y-auto border-border bg-card text-card-foreground shadow-md outline-none transition-transform duration-[var(--motion-normal)]",
        side === "left" && "inset-y-0 left-0 w-[min(20rem,88vw)] border-r data-[state=closed]:-translate-x-full",
        side === "right" && "inset-y-0 right-0 w-[min(20rem,88vw)] border-l data-[state=closed]:translate-x-full",
        side === "top" && "inset-x-0 top-0 max-h-[80dvh] border-b data-[state=closed]:-translate-y-full",
        side === "bottom" && "inset-x-0 bottom-0 max-h-[80dvh] border-t data-[state=closed]:translate-y-full",
        className,
      )}
      {...props}
    >
      {children}
      {!hideClose && (
        <DialogPrimitive.Close
          aria-label="Close panel"
          className="absolute right-4 top-4 rounded-sm p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X aria-hidden="true" size={16} />
        </DialogPrimitive.Close>
      )}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
));
SheetContent.displayName = DialogPrimitive.Content.displayName;

export const SheetTitle = DialogPrimitive.Title;
export const SheetDescription = DialogPrimitive.Description;
