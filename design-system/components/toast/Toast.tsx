import * as React from "react";
import * as ToastPrimitive from "@radix-ui/react-toast";
import { cn } from "../../src/lib/cn";
import "./toast.css";

export type ToastTone = "default" | "success" | "warning" | "danger" | "info";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone?: ToastTone;
  duration?: number;
}

type ToastContextValue = {
  publish: (toast: Omit<ToastItem, "id"> & { id?: string }) => void;
};

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);

  const publish = React.useCallback((toast: Omit<ToastItem, "id"> & { id?: string }) => {
    const id = toast.id ?? `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [...prev, { ...toast, id, tone: toast.tone ?? "default" }]);
  }, []);

  const dismiss = (id: string) => setItems((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ publish }}>
      <ToastPrimitive.Provider swipeDirection="right" duration={4000}>
        {children}
        {items.map((item) => (
          <ToastPrimitive.Root
            key={item.id}
            className={cn("ds-toast", `ds-toast--${item.tone}`)}
            duration={item.duration}
            onOpenChange={(open) => {
              if (!open) dismiss(item.id);
            }}
            data-testid="toast"
            data-tone={item.tone}
          >
            <div className="ds-toast__text">
              <ToastPrimitive.Title className="ds-toast__title" data-testid="toast-title">
                {item.title}
              </ToastPrimitive.Title>
              {item.description ? (
                <ToastPrimitive.Description className="ds-toast__desc" data-testid="toast-description">
                  {item.description}
                </ToastPrimitive.Description>
              ) : null}
            </div>
            <ToastPrimitive.Close className="ds-toast__close" aria-label="Đóng thông báo" data-testid="toast-close">
              ×
            </ToastPrimitive.Close>
          </ToastPrimitive.Root>
        ))}
        <ToastPrimitive.Viewport className="ds-toast__viewport" data-testid="toast-viewport" />
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  );
}
