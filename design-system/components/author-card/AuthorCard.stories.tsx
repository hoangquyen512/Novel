import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";
import { AuthorCard } from "./AuthorCard";

const meta: Meta<typeof AuthorCard> = { title: "Story/AuthorCard", component: AuthorCard, tags: ["autodocs"] };
export default meta;
type Story = StoryObj<typeof AuthorCard>;

export const Basic: Story = {
  render: () => {
    const [following, setFollowing] = useState(false);
    return (
      <AuthorCard
        name="QinQin"
        bio="Viết đô thị lãng mạn. Uống cà phê nhiều hơn ngủ."
        followers={12840}
        following={following}
        onFollowToggle={() => setFollowing((v) => !v)}
      />
    );
  },
};
