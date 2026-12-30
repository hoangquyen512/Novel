import * as React from "react";
import { cn } from "../../src/lib/cn";
import "./chapter-list.css";

export type ChapterPublishStatus = "draft" | "published" | "hidden";

export interface ChapterListItemData {
  id: string;
  title: string;
  status?: ChapterPublishStatus;
  wordCount?: number;
  updatedAtLabel?: string;
}

export interface ChapterListItemProps extends React.HTMLAttributes<HTMLElement> {
  chapter: ChapterListItemData;
  href?: string;
  draggableHandle?: boolean;
  selected?: boolean;
  testId?: string;
}

const statusText: Record<ChapterPublishStatus, string> = {
  draft: "Nháp · chưa đăng",
  published: "Đã đăng",
  hidden: "Đã ẩn",
};

export function ChapterListItem({
  chapter,
  href,
  draggableHandle,
  selected,
  className,
  testId = "chapter-list-item",
  ...props
}: ChapterListItemProps) {
  const Comp: React.ElementType = href ? "a" : "div";
  return (
    <Comp
      className={cn("ds-chapter-item", selected && "ds-chapter-item--selected", className)}
      href={href}
      data-testid={testId}
      data-status={chapter.status}
      {...props}
    >
      {draggableHandle ? (
        <span className="ds-chapter-item__handle" aria-hidden data-testid="chapter-list-item-handle">
          ⋮⋮
        </span>
      ) : null}
      <div className="ds-chapter-item__main">
        <div className="ds-chapter-item__title">{chapter.title}</div>
        <div className="ds-chapter-item__meta">
          {chapter.status ? statusText[chapter.status] : null}
          {chapter.wordCount != null ? ` · ${chapter.wordCount.toLocaleString("vi-VN")} từ` : ""}
          {chapter.updatedAtLabel ? ` · ${chapter.updatedAtLabel}` : ""}
        </div>
      </div>
    </Comp>
  );
}

export interface ChapterListProps extends React.HTMLAttributes<HTMLElement> {
  items: ChapterListItemData[];
  volumeLabel?: string;
  editable?: boolean;
  testId?: string;
  getHref?: (item: ChapterListItemData) => string | undefined;
}

export function ChapterList({
  items,
  volumeLabel,
  editable,
  className,
  testId = "chapter-list",
  getHref,
  ...props
}: ChapterListProps) {
  return (
    <section className={cn("ds-chapter-list", className)} data-testid={testId} {...props}>
      {volumeLabel ? <h2 className="ds-chapter-list__volume">{volumeLabel}</h2> : null}
      <ul className="ds-chapter-list__ul">
        {items.map((item) => (
          <li key={item.id}>
            <ChapterListItem chapter={item} href={getHref?.(item)} draggableHandle={editable} />
          </li>
        ))}
      </ul>
    </section>
  );
}
