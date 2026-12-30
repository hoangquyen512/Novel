import * as React from "react";
import { cn } from "../../src/lib/cn";
import { Button } from "../button/Button";
import "./chapter-navigator.css";

export interface ChapterNavigatorProps extends React.HTMLAttributes<HTMLElement> {
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onOpenPicker?: () => void;
  currentLabel?: string;
  testId?: string;
}

export function ChapterNavigator({
  hasPrev = true,
  hasNext = true,
  onPrev,
  onNext,
  onOpenPicker,
  currentLabel = "Chọn chương",
  className,
  testId = "chapter-navigator",
  ...props
}: ChapterNavigatorProps) {
  return (
    <nav
      className={cn("ds-chapter-nav", className)}
      data-testid={testId}
      aria-label="Chuyển chương"
      {...props}
    >
      <Button variant="secondary" disabled={!hasPrev} onClick={onPrev} testId="chapter-navigator-prev">
        ← Trước
      </Button>
      <Button variant="ghost" onClick={onOpenPicker} testId="chapter-navigator-picker">
        {currentLabel}
      </Button>
      <Button variant="secondary" disabled={!hasNext} onClick={onNext} testId="chapter-navigator-next">
        Sau →
      </Button>
    </nav>
  );
}
