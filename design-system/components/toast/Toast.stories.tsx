import type { Meta, StoryObj } from "@storybook/react";
import { ToastProvider, useToast } from "./Toast";
import { Button } from "../button/Button";

function Demo() {
  const { publish } = useToast();
  return (
    <div style={{ display: "flex", gap: 8 }}>
      <Button
        onClick={() =>
          publish({ title: "Đã lưu chương", description: "Bản nháp đồng bộ lúc 14:32", tone: "success" })
        }
      >
        Hiện toast
      </Button>
      <Button
        variant="danger"
        onClick={() => publish({ title: "Không lưu được", description: "Kiểm tra kết nối mạng", tone: "danger" })}
      >
        Toast lỗi
      </Button>
    </div>
  );
}

const meta: Meta = {
  title: "Core/Toast",
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <ToastProvider>
        <Story />
      </ToastProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj;

export const Basic: Story = { render: () => <Demo /> };
