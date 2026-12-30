import * as React from "react";
import { cn } from "../../src/lib/cn";
import "./reading-progress.css";

export interface ReadingProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  testId?: string;
}

export function ReadingProgress({ value, className, testId = "reading-progress", ...props }: ReadingProgressProps) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn("ds-reading-progress", className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label="Tiến độ đọc chương"
      data-testid={testId}
      {...props}
    >
      <div className="ds-reading-progress__bar" style={{ width: `${pct}%` }} />
    </div>
  );
}
