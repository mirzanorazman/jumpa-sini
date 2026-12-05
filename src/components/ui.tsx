"use client";

import Link from "next/link";
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from "react";
import { Close } from "./icons";

type Variant = "brand" | "inverse" | "secondary" | "ghost" | "danger";
type Size = "md" | "lg";

const VARIANT: Record<Variant, string> = {
  brand: "bg-brand-gradient text-santan font-extrabold shadow-brand",
  inverse: "bg-inverse text-inverse-ink font-bold",
  secondary: "bg-card text-ink border-[1.5px] border-line font-bold",
  ghost: "text-ink font-semibold underline-offset-4 hover:underline",
  danger: "bg-card text-danger border-[1.5px] border-line font-bold",
};
const SIZE: Record<Size, string> = { md: "min-h-12 rounded-2xl px-4 text-[15px]", lg: "min-h-[58px] rounded-[18px] px-5 text-lg" };

export function buttonClass(variant: Variant = "brand", size: Size = "md", extra = "") {
  return `inline-flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 ${VARIANT[variant]} ${SIZE[size]} ${extra}`;
}

export function Button({
  variant = "brand",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type={type} {...props} className={buttonClass(variant, size, className)} />;
}

export function ButtonLink({
  variant = "brand",
  size = "md",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link {...props} className={buttonClass(variant, size, className)} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[20px] border border-line bg-card p-4 ${className}`}>{children}</div>;
}

export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-11 shrink-0 rounded-full px-4 text-sm transition active:scale-95 ${
        active ? "bg-chip font-bold text-chip-ink" : "border-[1.5px] border-line bg-card font-semibold text-ink"
      }`}
    >
      {children}
    </button>
  );
}

/** Floating pill that sits on the map. */
export function Pill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`flex min-h-11 items-center gap-2 rounded-full bg-pill px-3.5 text-ink shadow-pill ${className}`}>{children}</div>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm font-semibold text-danger">
      {children}
    </p>
  );
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';

export function Sheet({
  open,
  onClose,
  title,
  children,
  headerExtra,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  headerExtra?: ReactNode;
  /** Pinned below the scrolling body, e.g. the sheet's primary action. */
  footer?: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const first = panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return closeRef.current();
      if (e.key !== "Tab" || !panel.current) return;
      const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) return;
      const [a, z] = [items[0], items[items.length - 1]];
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault();
        a.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-kicap/50 js-fade-in" onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[30px] bg-sheet text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`min-h-0 overflow-y-auto px-4 pt-2.5 ${footer ? "pb-4" : "pb-[max(env(safe-area-inset-bottom),20px)]"}`}
        >
          <div className="mx-auto mb-3 h-[5px] w-10 rounded-full bg-line" />
          <div className="mb-4 flex items-center gap-2">
            <h2 id={titleId} className="flex-1 font-display text-2xl font-extrabold tracking-tight">
              {title}
            </h2>
            {headerExtra}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex size-11 items-center justify-center rounded-full bg-card text-ink"
            >
              <Close size={18} />
            </button>
          </div>
          {children}
        </div>
        {footer && (
          <div className="border-t border-line px-4 pt-3 pb-[max(env(safe-area-inset-bottom),20px)]">{footer}</div>
        )}
      </div>
    </div>
  );
}

export function ConfirmSheet({
  open,
  title,
  body,
  confirmLabel,
  danger,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Sheet open={open} onClose={onCancel} title={title}>
      <div className="flex flex-col gap-4">
        {body && <div className="text-[15px] text-muted">{body}</div>}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={danger ? "danger" : "brand"} onClick={onConfirm} disabled={busy}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
