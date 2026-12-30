import Link from "next/link";

import { cn } from "@/lib/utils";

/** Marca gráfica: una señal de parqueadero con la Z de ZonaParkCol. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-signal font-display text-ink ring-ink/20 grid size-9 shrink-0 place-items-center rounded-[0.7rem] text-lg leading-none font-black shadow-[inset_0_-3px_0_0_rgba(22,26,38,0.22)] ring-1",
        className,
      )}
    >
      Z
    </span>
  );
}

type BrandProps = {
  href?: string;
  inverted?: boolean;
  className?: string;
  markClassName?: string;
};

export function Brand({ href = "/", inverted = false, className, markClassName }: BrandProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current",
        inverted ? "text-paper" : "text-ink",
        className,
      )}
      aria-label="ZonaParkCol, ir al inicio"
    >
      <BrandMark className={markClassName} />
      <span className="font-display text-[1.15rem] leading-none font-extrabold tracking-[-0.03em]">
        ZonaPark<span className={inverted ? "text-signal" : "text-ink/60"}>Col</span>
      </span>
    </Link>
  );
}
