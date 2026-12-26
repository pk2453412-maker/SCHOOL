"use client";

import { type ReactNode, useId } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { editorialPhotos, type EditorialPhotoKey } from "../content/editorial-photos";
import s from "./home.module.css";

export function Photo({
  name,
  className = "",
  sizes = "(max-width: 800px) 100vw, 48vw",
}: {
  name: EditorialPhotoKey;
  className?: string;
  sizes?: string;
}) {
  const photo = editorialPhotos[name];
  return (
    <div className={s.photo + " " + className}>
      <Image src={photo.src} fill sizes={sizes} alt={photo.alt} />
    </div>
  );
}

export function More({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={s.more} prefetch={false}>
      {children}
      <ArrowUpRight size={17} aria-hidden />
    </Link>
  );
}

export function Tabs({
  title,
  items,
  value,
  change,
  vertical = false,
  className = "",
}: {
  title: string;
  items: readonly ReactNode[];
  value: number;
  change: (i: number) => void;
  vertical?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div
      role="tablist"
      aria-label={title}
      aria-orientation={vertical ? "vertical" : "horizontal"}
      className={s.tabs + " " + className}
      onKeyDown={(e) => {
        const next =
          e.key === "ArrowRight" || (vertical && e.key === "ArrowDown")
            ? (value + 1) % items.length
            : e.key === "ArrowLeft" || (vertical && e.key === "ArrowUp")
              ? (value + items.length - 1) % items.length
              : e.key === "Home"
                ? 0
                : e.key === "End"
                  ? items.length - 1
                  : -1;
        if (next < 0) return;
        e.preventDefault();
        change(next);
        document.getElementById(id + next)?.focus();
      }}
    >
      {items.map((item, i) => (
        <button
          id={id + i}
          type="button"
          role="tab"
          aria-selected={value === i}
          tabIndex={value === i ? 0 : -1}
          key={i}
          onClick={() => change(i)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}
