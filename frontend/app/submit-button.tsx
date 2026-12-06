"use client";

import { useFormStatus } from "react-dom";

type Props = {
  children: React.ReactNode;
  pendingText: string;
  className?: string;
  // Asked before submitting, for actions that cannot be undone.
  confirmText?: string;
};

// Plain server-action forms give no feedback while saving, so a second click would submit twice.
export function SubmitButton({ children, pendingText, className, confirmText }: Props) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className={className}
      onClick={(e) => {
        if (confirmText && !window.confirm(confirmText)) e.preventDefault();
      }}
    >
      {pending ? pendingText : children}
    </button>
  );
}
