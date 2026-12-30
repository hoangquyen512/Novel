import * as React from "react";
import { cn } from "../../src/lib/cn";
import "./input.css";

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  error?: boolean;
  inputSize?: "sm" | "md";
  testId?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, inputSize = "md", testId, type = "text", id, ...props }, ref) => {
    return (
      <input
        ref={ref}
        id={id}
        type={type}
        className={cn("ds-input", `ds-input--${inputSize}`, error && "ds-input--error", className)}
        aria-invalid={error || undefined}
        data-testid={testId ?? "input"}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";
