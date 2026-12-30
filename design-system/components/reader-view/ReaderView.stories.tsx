import type { Meta, StoryObj } from "@storybook/react";
import { ReaderView } from "./ReaderView";

const meta: Meta<typeof ReaderView> = { title: "Reader/ReaderView", component: ReaderView, tags: ["autodocs"] };
export default meta;
type Story = StoryObj<typeof ReaderView>;

const sample = (
  <>
    <p>Cô ấy ngẩng lên: “Chuyện này, liệu mình có thể viết tiếp được không?” Tiếng mưa đập vào mái ngói cũ, từng nhịp một.</p>
    <p>ệ · ữ · ầ · ướ · ngữ · thuộc · khiếu — kiểm dấu tiếng Việt trên Literata.</p>
  </>
);

export const Dark: Story = { args: { title: "Chương 1 — Đêm phố cổ", readerTheme: "dark", children: sample } };
export const Sepia: Story = { args: { title: "Chương 1 — Đêm phố cổ", readerTheme: "sepia", children: sample } };
export const Light: Story = { args: { title: "Chương 1 — Đêm phố cổ", readerTheme: "light", children: sample } };
