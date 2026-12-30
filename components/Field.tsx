"use client";

import { useState, type ComponentProps } from "react";
import type { IconType } from "react-icons";
import { LuEye, LuEyeOff } from "react-icons/lu";

const box =
  "w-full rounded-xl border border-neutral-200 bg-neutral-50 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 disabled:bg-neutral-100 disabled:text-neutral-600";

export function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 short:mb-1.5 block text-[13px] font-semibold">
      {children}
    </label>
  );
}

type InputProps = { label?: string; icon?: IconType } & ComponentProps<"input">;

export function Input({ label, icon: Icon, id, className = "", type, ...rest }: InputProps) {
  const [terlihat, setTerlihat] = useState(false);
  const sandi = type === "password";
  const inputId = id ?? rest.name;
  return (
    <div className={className}>
      {label && <Label htmlFor={inputId}>{label}</Label>}
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-neutral-400" />}
        {/* ::-ms-reveal: ikon mata bawaan Edge disembunyikan supaya tidak dobel */}
        <input id={inputId} type={sandi && terlihat ? "text" : type} className={`${box} h-12 short:h-11 ${Icon ? "pl-11" : "pl-4"} ${sandi ? "pr-12 [&::-ms-reveal]:hidden" : "pr-4"}`} {...rest} />
        {sandi && (
          <button
            type="button"
            onClick={() => setTerlihat(!terlihat)}
            aria-label={terlihat ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
            title={terlihat ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
            className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-neutral-600 hover:text-primary-600"
          >
            {terlihat ? <LuEyeOff className="size-[18px]" /> : <LuEye className="size-[18px]" />}
          </button>
        )}
      </div>
    </div>
  );
}

export function TextArea({ label, id, ...rest }: { label?: string } & ComponentProps<"textarea">) {
  const inputId = id ?? rest.name;
  return (
    <div>
      {label && <Label htmlFor={inputId}>{label}</Label>}
      <textarea id={inputId} rows={3} className={`${box} p-4`} {...rest} />
    </div>
  );
}

export function Select({ label, id, children, ...rest }: { label?: string } & ComponentProps<"select">) {
  const inputId = id ?? rest.name;
  return (
    <div>
      {label && <Label htmlFor={inputId}>{label}</Label>}
      <select id={inputId} className={`${box} h-12 px-4`} {...rest}>
        {children}
      </select>
    </div>
  );
}

export function ErrorText({ children }: { children?: React.ReactNode }) {
  return children ? (
    <p role="alert" className="rounded-xl bg-revision-bg px-4 py-3 text-sm text-revision">
      {children}
    </p>
  ) : null;
}
