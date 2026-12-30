import Link from "next/link";
import type { ComponentProps } from "react";

const VARIANT = {
  primary: "bg-primary-500 text-white hover:bg-primary-600",
  soft: "bg-primary-50 text-primary-600 border border-primary-200 hover:bg-primary-100",
  outline: "bg-white text-neutral-900 border border-neutral-200 hover:bg-neutral-50",
  ghost: "text-neutral-600 hover:bg-neutral-100",
  dark: "bg-primary-700 text-white hover:bg-primary-900",
  success: "bg-approved text-white hover:brightness-95",
  danger: "bg-revision-bg text-revision hover:brightness-95",
  white: "bg-white text-primary-600 hover:bg-primary-50",
} as const;

type Variant = keyof typeof VARIANT;
const base =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 h-11 text-[13px] font-semibold transition disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap";

type Props = { variant?: Variant; href?: string } & ComponentProps<"button">;

export function Button({ variant = "primary", href, className = "", children, ...rest }: Props) {
  const cls = `${base} ${VARIANT[variant]} ${className}`;
  if (href)
    return (
      <Link href={href} className={cls} onClick={rest.onClick as unknown as React.MouseEventHandler<HTMLAnchorElement>}>
        {children}
      </Link>
    );
  return (
    <button type="button" className={cls} {...rest}>
      {children}
    </button>
  );
}
