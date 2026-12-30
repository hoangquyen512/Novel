import * as React from "react";
import { cn } from "../../src/lib/cn";
import "./reader-view.css";

export type ReaderTheme = "light" | "dark" | "sepia";
export type ReaderFont = "literata" | "crimson" | "system";

export interface ReaderViewProps extends React.HTMLAttributes<HTMLElement> {
  title: string;
  children: React.ReactNode;
  readerTheme?: ReaderTheme;
  fontSize?: "sm" | "md" | "lg" | "xl" | "2xl";
  fontFamily?: ReaderFont;
  lineHeight?: "snug" | "reader" | "loose";
  testId?: string;
}

const fontMap: Record<ReaderFont, string> = {
  literata: "var(--font-serif)",
  crimson: "var(--font-serif-alt)",
  system: "var(--font-ui)",
};

export function ReaderView({
  title,
  children,
  readerTheme = "dark",
  fontSize = "lg",
  fontFamily = "literata",
  lineHeight = "reader",
  className,
  testId = "reader-view",
  style,
  ...props
}: ReaderViewProps) {
  return (
    <article
      className={cn("ds-reader-view", "reader-scope", className)}
      data-reader-theme={readerTheme}
      data-testid={testId}
      style={
        {
          ...style,
          ["--reader-font" as string]: fontMap[fontFamily],
          ["--reader-size" as string]: `var(--font-size-reader-${fontSize})`,
          ["--reader-leading" as string]:
            lineHeight === "snug"
              ? "var(--line-height-snug)"
              : lineHeight === "loose"
                ? "var(--line-height-loose)"
                : "var(--line-height-reader)",
        } as React.CSSProperties
      }
      {...props}
    >
      <h1 className="ds-reader-view__title" data-testid="reader-view-title">
        {title}
      </h1>
      <div className="ds-reader-view__body" data-testid="reader-view-body">
        {children}
      </div>
    </article>
  );
}
