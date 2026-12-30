import type { Meta, StoryObj } from "@storybook/react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./Card";
import { Button } from "../button/Button";

const meta: Meta<typeof Card> = {
  title: "Core/Card",
  component: Card,
  tags: ["autodocs"],
};
export default meta;
type Story = StoryObj<typeof Card>;

export const Basic: Story = {
  render: () => (
    <Card style={{ width: 360 }}>
      <CardHeader>
        <CardTitle>Ánh Trăng Trên Phố Cổ</CardTitle>
        <CardDescription>QinQin · 128 chương · Đang ra</CardDescription>
      </CardHeader>
      <CardContent>Tóm tắt ngắn hiển thị trên thẻ truyện hoặc khối form.</CardContent>
      <CardFooter>
        <Button variant="secondary">Theo dõi</Button>
        <Button>Đọc tiếp</Button>
      </CardFooter>
    </Card>
  ),
};
