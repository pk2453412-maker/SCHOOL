"use client";
import { Printer } from "lucide-react";
import s from "./reading.module.css";
export function PrintPolicy() {
  return (
    <button type="button" className={s.textLink} onClick={() => window.print()}>
      <Printer size={17} aria-hidden />
      Print policy
    </button>
  );
}
