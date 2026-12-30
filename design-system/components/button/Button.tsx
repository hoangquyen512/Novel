import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "../../src/lib/cn";
import "./button.css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "icon";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  asChild?: boolean;
  /** data-testid mặc định: button / button-{variant} */
  testId?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      asChild = false,
      testId,
      children,
      type = "button",
      ...props
    },
    ref,
  ) => {
    const Comp = asChild ? Slot : "button";
    const isDisabled = disabled || loading;
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(
          "ds-btn",
          `ds-btn--${variant}`,
          `ds-btn--${size}`,
          loading && "ds-btn--loading",
          className,
        )}
        disabled={asChild ? undefined : isDisabled}
        aria-disabled={isDisabled || undefined}
        aria-busy={loading || undefined}
        data-testid={testId ?? (variant === "icon" ? "button-icon" : `button-${variant}`)}
        {...props}
      >
        {loading ? <span className="ds-btn__spinner" aria-hidden /> : null}
        <span className={cn("ds-btn__label", loading && "ds-btn__label--hidden")}>{children}</span>
      </Comp>
    );
  },
);
Button.displayName = "Button";
