import * as React from "react";
import { cn } from "../../src/lib/cn";
import { StoryCard, type StoryCardProps } from "../story-card/StoryCard";
import "./story-row.css";

export interface StoryRowProps extends React.HTMLAttributes<HTMLElement> {
  title?: string;
  items: Omit<StoryCardProps, "layout">[];
  testId?: string;
}

/** Hàng ngang cuộn (carousel đơn giản — không phụ thuộc lib). */
export function StoryRow({ title, items, className, testId = "story-row", ...props }: StoryRowProps) {
  return (
    <section className={cn("ds-story-row", className)} data-testid={testId} {...props}>
      {title ? <h2 className="ds-story-row__title">{title}</h2> : null}
      <div className="ds-story-row__scroller" data-testid="story-row-scroller">
        {items.map((item, i) => (
          <StoryCard key={item.title + i} layout="vertical" {...item} />
        ))}
      </div>
    </section>
  );
}

export interface StoryGridProps extends React.HTMLAttributes<HTMLElement> {
  items: Omit<StoryCardProps, "layout">[];
  testId?: string;
}

export function StoryGrid({ items, className, testId = "story-grid", ...props }: StoryGridProps) {
  return (
    <div className={cn("ds-story-grid", className)} data-testid={testId} {...props}>
      {items.map((item, i) => (
        <StoryCard key={item.title + i} layout="vertical" {...item} />
      ))}
    </div>
  );
}
