import type { Meta, StoryObj } from "@storybook/react";
import { StoryGrid, StoryRow } from "./StoryRow";

const items = [
  { title: "Ánh Trăng Trên Phố Cổ", author: "QinQin", chapterCount: 128, status: "ongoing" as const },
  { title: "Biên niên ký biển sương", author: "Lan", chapterCount: 56, status: "completed" as const },
  { title: "Café giờ tan tầm", author: "Minh", chapterCount: 20, status: "ongoing" as const },
  { title: "Thư gửi bản thân", author: "Hà", chapterCount: 12, status: "ongoing" as const },
];

const meta: Meta = { title: "Story/StoryRow", tags: ["autodocs"] };
export default meta;

export const Row: StoryObj = {
  render: () => <StoryRow title="Đang thịnh hành" items={items} />,
};
export const Grid: StoryObj = {
  render: () => <StoryGrid items={items} />,
};
