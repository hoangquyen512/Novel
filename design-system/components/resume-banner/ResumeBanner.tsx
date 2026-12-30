import * as React from "react";
import { cn } from "../../src/lib/cn";
import { Button } from "../button/Button";
import "./resume-banner.css";

export interface ResumeBannerProps extends React.HTMLAttributes<HTMLElement> {
  chapterLabel: string;
  progressLabel?: string;
  onResume?: () => void;
  onDismiss?: () => void;
  testId?: string;
}

export function ResumeBanner({
  chapterLabel,
  progressLabel,
  onResume,
  onDismiss,
  className,
  testId = "resume-banner",
  ...props
}: ResumeBannerProps) {
  return (
    <div className={cn("ds-resume-banner", className)} data-testid={testId} role="status" {...props}>
      <div className="ds-resume-banner__text">
        <strong>Đọc tiếp</strong>
        <span>
          {chapterLabel}
          {progressLabel ? ` · ${progressLabel}` : ""}
        </span>
      </div>
      <div className="ds-resume-banner__actions">
        {onDismiss ? (
          <Button variant="ghost" size="sm" onClick={onDismiss} testId="resume-banner-dismiss">
            Đóng
          </Button>
        ) : null}
        <Button size="sm" onClick={onResume} testId="resume-banner-continue">
          Tiếp tục
        </Button>
      </div>
    </div>
  );
}
