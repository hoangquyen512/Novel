import * as React from "react";
import { cn } from "../../src/lib/cn";
import "./link.css";

export interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  tone?: "default" | "muted" | "brand";
  testId?: string;
}

export const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(
  ({ className, tone = "default", testId, children, ...props }, ref) => (
    <a
      ref={ref}
      className={cn("ds-link", `ds-link--${tone}`, className)}
      data-testid={testId ?? "link"}
      {...props}
    >
      {children}
    </a>
  ),
);
Link.displayName = "Link";
