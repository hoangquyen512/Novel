import * as React from "react";
import { cn } from "../../src/lib/cn";
import "./logo.css";

/**
 * Official mark is the user-supplied fox artwork (`brand/qincomic-logo.png`).
 */
import foxLogo from "../../brand/qincomic-logo.png";

export type LogoVariant =
  | "mark"
  | "mark-dark"
  | "mark-mono"
  | "lockup"
  | "lockup-dark"
  | "mascot"
  | "favicon"
  | "wordmark";

export type LogoSize = "sm" | "md" | "lg" | "xl";

export interface LogoProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: LogoVariant;
  size?: LogoSize;
  /** When true, pick dark-surface assets for mark/lockup if variant is generic */
  onDark?: boolean;
  title?: string;
  testId?: string;
}

const sizePx: Record<LogoSize, number> = {
  sm: 24,
  md: 32,
  lg: 48,
  xl: 96,
};

const lockupHeight: Record<LogoSize, number> = {
  sm: 28,
  md: 36,
  lg: 48,
  xl: 72,
};

function resolveSrc(_variant: LogoVariant, _onDark?: boolean): string {
  return foxLogo;
}

export function Logo({
  variant = "mark",
  size = "md",
  onDark = false,
  title = "QinComic",
  className,
  testId = "brand-logo",
  ...props
}: LogoProps) {
  const isLockup = variant === "lockup" || variant === "lockup-dark" || variant === "wordmark";
  const src = resolveSrc(variant, onDark);
  const height = isLockup ? lockupHeight[size] : sizePx[size];
  const width = height;

  return (
    <span
      className={cn("ds-logo", `ds-logo--${variant}`, className)}
      data-testid={testId}
      data-variant={variant}
      {...props}
    >
      <img
        src={src}
        alt={title}
        width={width}
        height={height}
        className="ds-logo__img"
        draggable={false}
      />
    </span>
  );
}

/** Paths for non-React consumers (HTML, PWA manifest). */
export const logoAssets = {
  logo: "/brand/qincomic-logo.png",
  appIcon1024: "/brand/qincomic-logo.png",
  icon512: "/brand/qincomic-logo.png",
  icon192: "/brand/qincomic-logo.png",
  icon96: "/brand/qincomic-logo.png",
  favicon48: "/brand/qincomic-logo.png",
  favicon32: "/brand/qincomic-logo.png",
  mascot: "/brand/qincomic-logo.png",
  iconDark: "/brand/qincomic-logo.png",
  monoDark: "/brand/qincomic-logo.png",
  monoLight: "/brand/qincomic-logo.png",
  lockup: "/brand/qincomic-logo.png",
  lockupDark: "/brand/qincomic-logo.png",
} as const;
