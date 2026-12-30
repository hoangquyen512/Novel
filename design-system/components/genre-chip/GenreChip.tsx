import * as React from "react";
import { cn } from "../../src/lib/cn";
import "./genre-chip.css";

export interface GenreChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  as?: "button" | "span";
  testId?: string;
}

export function GenreChip({
  className,
  selected,
  as = "button",
  testId = "genre-chip",
  children,
  ...props
}: GenreChipProps) {
  const Comp = as === "span" ? "span" : "button";
  return (
    <Comp
      type={as === "button" ? "button" : undefined}
      className={cn("ds-genre-chip", selected && "ds-genre-chip--selected", className)}
      data-testid={testId}
      aria-pressed={as === "button" ? !!selected : undefined}
      {...(props as object)}
    >
      {children}
    </Comp>
  );
}
