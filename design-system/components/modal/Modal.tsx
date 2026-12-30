import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "../../src/lib/cn";
import { Button } from "../button/Button";
import "./modal.css";

export interface ModalProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  trigger?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  testId?: string;
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  trigger,
  size = "md",
  testId = "modal",
}: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
      <Dialog.Portal>
        <Dialog.Overlay className="ds-modal__overlay" data-testid={`${testId}-overlay`} />
        <Dialog.Content
          className={cn("ds-modal__content", `ds-modal__content--${size}`)}
          data-testid={testId}
          aria-describedby={description ? `${testId}-desc` : undefined}
        >
          <div className="ds-modal__header">
            <Dialog.Title className="ds-modal__title" data-testid={`${testId}-title`}>
              {title}
            </Dialog.Title>
            {description ? (
              <Dialog.Description
                id={`${testId}-desc`}
                className="ds-modal__desc"
                data-testid={`${testId}-description`}
              >
                {description}
              </Dialog.Description>
            ) : null}
          </div>
          <div className="ds-modal__body" data-testid={`${testId}-body`}>
            {children}
          </div>
          <div className="ds-modal__footer" data-testid={`${testId}-footer`}>
            {footer ?? (
              <Dialog.Close asChild>
                <Button variant="secondary">Đóng</Button>
              </Dialog.Close>
            )}
          </div>
          <Dialog.Close asChild>
            <Button
              variant="icon"
              className="ds-modal__close"
              aria-label="Đóng hộp thoại"
              testId={`${testId}-close`}
            >
              ×
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const ModalClose = Dialog.Close;
