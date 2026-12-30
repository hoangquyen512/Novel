import * as React from "react";
import { cn } from "../../src/lib/cn";
import { GenreChip } from "../genre-chip/GenreChip";
import "./story-card.css";

export type StoryCardLayout = "vertical" | "horizontal" | "compact";
export type StoryStatus = "ongoing" | "completed" | "hiatus" | "draft";

export interface StoryCardProps extends React.HTMLAttributes<HTMLElement> {
  layout?: StoryCardLayout;
  title: string;
  author: string;
  coverUrl?: string;
  coverSrcSet?: string;
  coverSizes?: string;
  coverAlt?: string;
  genres?: string[];
  status?: StoryStatus;
  chapterCount?: number;
  badgeVip?: boolean;
  href?: string;
  testId?: string;
}

const statusLabel: Record<StoryStatus, string> = {
  ongoing: "Đang ra",
  completed: "Hoàn",
  hiatus: "Tạm dừng",
  draft: "Nháp",
};

export function StoryCard({
  layout = "vertical",
  title,
  author,
  coverUrl,
  coverSrcSet,
  coverSizes = "(max-width: 640px) 42vw, 160px",
  coverAlt = "",
  genres = [],
  status,
  chapterCount,
  badgeVip,
  href,
  className,
  testId = "story-card",
  ...props
}: StoryCardProps) {
  const Comp: React.ElementType = href ? "a" : "article";
  return (
    <Comp
      className={cn("ds-story-card", `ds-story-card--${layout}`, className)}
      href={href}
      data-testid={testId}
      data-layout={layout}
      {...props}
    >
      <div className="ds-story-card__cover" data-testid="story-card-cover">
        {coverUrl ? (
          <img
            src={coverUrl}
            srcSet={coverSrcSet}
            sizes={coverSizes}
            alt={coverAlt || title}
            width={120}
            height={180}
            loading="lazy"
          />
        ) : (
          <div className="ds-story-card__cover-placeholder" aria-hidden />
        )}
        <div className="ds-story-card__badges">
          {badgeVip ? <span className="ds-story-card__badge ds-story-card__badge--vip">VIP</span> : null}
        </div>
      </div>
      <div className="ds-story-card__body">
        <h3 className="ds-story-card__title" data-testid="story-card-title">
          {title}
        </h3>
        <p className="ds-story-card__meta" data-testid="story-card-meta">
          {author}
          {chapterCount != null ? ` · ${chapterCount} chương` : ""}
          {status ? ` · ${statusLabel[status]}` : ""}
        </p>
        {layout !== "compact" && genres.length > 0 ? (
          <div className="ds-story-card__genres">
            {genres.slice(0, 3).map((g) => (
              <GenreChip key={g} as="span">
                {g}
              </GenreChip>
            ))}
          </div>
        ) : null}
      </div>
    </Comp>
  );
}
