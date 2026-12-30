import * as React from "react";
import { cn } from "../../src/lib/cn";
import "./card.css";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: "none" | "sm" | "md" | "lg";
  interactive?: boolean;
  testId?: string;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, padding = "md", interactive, testId, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "ds-card",
        `ds-card--pad-${padding}`,
        interactive && "ds-card--interactive",
        className,
      )}
      data-testid={testId ?? "card"}
      {...props}
    />
  ),
);
Card.displayName = "Card";

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("ds-card__header", className)} data-testid="card-header" {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("ds-card__title", className)} data-testid="card-title" {...props} />;
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("ds-card__desc", className)} data-testid="card-description" {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("ds-card__content", className)} data-testid="card-content" {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("ds-card__footer", className)} data-testid="card-footer" {...props} />;
}
