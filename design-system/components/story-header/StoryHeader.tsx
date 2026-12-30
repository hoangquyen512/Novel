import * as React from "react";
import { cn } from "../../src/lib/cn";
import { Button } from "../button/Button";
import { GenreChip } from "../genre-chip/GenreChip";
import "./story-header.css";

export interface StoryHeaderProps extends React.HTMLAttributes<HTMLElement> {
  title: string;
  authorName: string;
  authorHref?: string;
  coverUrl?: string;
  genres?: string[];
  statusLabel?: string;
  synopsis?: string;
  onRead?: () => void;
  onLibrary?: () => void;
  testId?: string;
}

export function StoryHeader({
  title,
  authorName,
  authorHref,
  coverUrl,
  genres = [],
  statusLabel,
  synopsis,
  onRead,
  onLibrary,
  className,
  testId = "story-header",
  ...props
}: StoryHeaderProps) {
  return (
    <header className={cn("ds-story-header", className)} data-testid={testId} {...props}>
      <div className="ds-story-header__cover">
        {coverUrl ? (
          <img src={coverUrl} alt="" width={160} height={240} />
        ) : (
          <div className="ds-story-header__cover-ph" aria-hidden />
        )}
      </div>
      <div className="ds-story-header__main">
        <h1 className="ds-story-header__title" data-testid="story-header-title">
          {title}
        </h1>
        <p className="ds-story-header__author">
          {authorHref ? <a href={authorHref}>{authorName}</a> : authorName}
          {statusLabel ? <span> · {statusLabel}</span> : null}
        </p>
        {genres.length ? (
          <div className="ds-story-header__genres">
            {genres.map((g) => (
              <GenreChip key={g} as="span">
                {g}
              </GenreChip>
            ))}
          </div>
        ) : null}
        {synopsis ? (
          <p className="ds-story-header__synopsis" data-testid="story-header-synopsis">
            {synopsis}
          </p>
        ) : null}
        <div className="ds-story-header__actions">
          {onRead ? (
            <Button onClick={onRead} testId="story-header-read">
              Đọc từ đầu
            </Button>
          ) : null}
          {onLibrary ? (
            <Button variant="secondary" onClick={onLibrary} testId="story-header-library">
              Thêm vào tủ
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
