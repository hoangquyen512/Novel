import type { Meta, StoryObj } from "@storybook/react";
import { StoryHeader } from "./StoryHeader";

const meta: Meta<typeof StoryHeader> = { title: "Story/StoryHeader", component: StoryHeader, tags: ["autodocs"] };
export default meta;
type Story = StoryObj<typeof StoryHeader>;

export const Basic: Story = {
  args: {
    title: "Ánh Trăng Trên Phố Cổ",
    authorName: "QinQin",
    genres: ["Lãng mạn", "Đô thị"],
    statusLabel: "Đang ra",
    synopsis: "Một đêm mưa trên phố cổ, hai người lạ nhận ra họ đã viết về nhau từ lâu.",
    onRead: () => undefined,
    onLibrary: () => undefined,
  },
};
