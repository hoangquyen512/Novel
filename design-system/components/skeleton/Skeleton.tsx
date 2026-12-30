import * as React from "react";
import "./skeleton.css";

export function Skeleton({ testId = "skeleton" }: { testId?: string }) {
  return <div className="ds-skeleton" data-testid={testId} aria-hidden="true" />;
}
