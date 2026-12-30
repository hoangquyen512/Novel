import type { Meta, StoryObj } from "@storybook/react";
import { ChapterList } from "./ChapterList";

const meta: Meta<typeof ChapterList> = { title: "Story/ChapterList", component: ChapterList, tags: ["autodocs"] };
export default meta;
type Story = StoryObj<typeof ChapterList>;

export const Reader: Story = {
  args: {
    volumeLabel: "Tập 1",
    items: [
      { id: "1", title: "Chương 1 — Đêm phố cổ", status: "published", wordCount: 3200 },
      { id: "2", title: "Chương 2 — Người dưới mưa", status: "published", wordCount: 4100 },
      { id: "3", title: "Chương 3 — Bản thảo cũ", status: "published", wordCount: 2800 },
    ],
    getHref: (i) => `#/chapter/${i.id}`,
  },
};

export const AuthorEditable: Story = {
  args: {
    editable: true,
    items: [
      { id: "1", title: "Chương 1", status: "published", updatedAtLabel: "hôm qua" },
      { id: "2", title: "Chương 2 (nháp)", status: "draft", updatedAtLabel: "vừa xong" },
      { id: "3", title: "Chương 3", status: "hidden", updatedAtLabel: "3 ngày trước" },
    ],
  },
};
