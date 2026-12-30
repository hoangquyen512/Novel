import * as React from "react";
import { cn } from "../../src/lib/cn";
import { Button } from "../button/Button";
import "./author-card.css";

export interface AuthorCardProps extends React.HTMLAttributes<HTMLElement> {
  name: string;
  avatarUrl?: string;
  bio?: string;
  followers?: number;
  following?: boolean;
  onFollowToggle?: () => void;
  href?: string;
  testId?: string;
}

export function AuthorCard({
  name,
  avatarUrl,
  bio,
  followers,
  following,
  onFollowToggle,
  href,
  className,
  testId = "author-card",
  ...props
}: AuthorCardProps) {
  return (
    <article className={cn("ds-author-card", className)} data-testid={testId} {...props}>
      <div className="ds-author-card__avatar" aria-hidden={!avatarUrl}>
        {avatarUrl ? <img src={avatarUrl} alt="" width={48} height={48} /> : <span>{name.slice(0, 1)}</span>}
      </div>
      <div className="ds-author-card__body">
        {href ? (
          <a className="ds-author-card__name" href={href} data-testid="author-card-name">
            {name}
          </a>
        ) : (
          <div className="ds-author-card__name" data-testid="author-card-name">
            {name}
          </div>
        )}
        {followers != null ? (
          <div className="ds-author-card__meta">{followers.toLocaleString("vi-VN")} người theo dõi</div>
        ) : null}
        {bio ? <p className="ds-author-card__bio">{bio}</p> : null}
      </div>
      {onFollowToggle ? (
        <Button
          variant={following ? "secondary" : "primary"}
          size="sm"
          onClick={onFollowToggle}
          testId="author-card-follow"
          aria-pressed={following}
        >
          {following ? "Đang theo dõi" : "Theo dõi"}
        </Button>
      ) : null}
    </article>
  );
}
