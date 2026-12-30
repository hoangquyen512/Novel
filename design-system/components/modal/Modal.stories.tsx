import type { Meta, StoryObj } from "@storybook/react";
import { Modal, ModalClose } from "./Modal";
import { Button } from "../button/Button";

const meta: Meta<typeof Modal> = {
  title: "Core/Modal",
  component: Modal,
  tags: ["autodocs"],
};
export default meta;
type Story = StoryObj<typeof Modal>;

export const Basic: Story = {
  render: () => (
    <Modal
      title="Xóa chương?"
      description="Chương sẽ được đưa vào thùng rác trong 30 ngày."
      trigger={<Button variant="danger">Xóa</Button>}
      footer={
        <>
          <ModalClose asChild>
            <Button variant="secondary">Hủy</Button>
          </ModalClose>
          <Button variant="danger">Xóa chương</Button>
        </>
      }
    >
      Hành động có thể hoàn tác trong thời gian giữ soft-delete.
    </Modal>
  ),
};
