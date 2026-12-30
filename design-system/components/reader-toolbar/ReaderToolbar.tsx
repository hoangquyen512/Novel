import * as React from "react";
import { cn } from "../../src/lib/cn";
import { Button } from "../button/Button";
import "./reader-toolbar.css";

export interface ReaderToolbarProps extends React.HTMLAttributes<HTMLElement> {
  storyTitle: string;
  chapterTitle: string;
  onBack?: () => void;
  onOpenSettings?: () => void;
  onOpenToc?: () => void;
  hidden?: boolean;
  testId?: string;
}

export function ReaderToolbar({
  storyTitle,
  chapterTitle,
  onBack,
  onOpenSettings,
  onOpenToc,
  hidden,
  className,
  testId = "reader-toolbar",
  ...props
}: ReaderToolbarProps) {
  return (
    <div
      className={cn("ds-reader-toolbar", hidden && "ds-reader-toolbar--hidden", className)}
      data-testid={testId}
      role="toolbar"
      aria-label="Thanh công cụ đọc"
      aria-hidden={hidden || undefined}
      {...props}
    >
      <Button variant="icon" aria-label="Quay lại" onClick={onBack} testId="reader-toolbar-back">
        ←
      </Button>
      <div className="ds-reader-toolbar__titles">
        <div className="ds-reader-toolbar__story">{storyTitle}</div>
        <div className="ds-reader-toolbar__chapter">{chapterTitle}</div>
      </div>
      <Button variant="icon" aria-label="Mục lục" onClick={onOpenToc} testId="reader-toolbar-toc">
        ≡
      </Button>
      <Button
        variant="icon"
        aria-label="Cài đặt đọc"
        onClick={onOpenSettings}
        testId="reader-settings-open"
      >
        ⚙
      </Button>
    </div>
  );
}
