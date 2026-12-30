import * as React from "react";
import "./empty-state.css";

export interface EmptyStateProps {
  title: string;
  description?: string;
  testId?: string;
}

export function EmptyState({ title, description, testId = "empty-state" }: EmptyStateProps) {
  return (
    <div className="ds-empty" data-testid={testId} role="status">
      <p className="ds-empty__title">{title}</p>
      {description ? <p className="ds-empty__body">{description}</p> : null}
    </div>
  );
}
