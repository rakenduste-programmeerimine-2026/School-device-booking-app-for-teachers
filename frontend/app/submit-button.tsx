"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { ConfirmDialog } from "./confirm-dialog";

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
  const button = useRef<HTMLButtonElement>(null);
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button
        ref={button}
        disabled={pending}
        className={className}
        onClick={(e) => {
          if (!confirmText) return;
          e.preventDefault();
          setAsking(true);
        }}
      >
        {pending ? pendingText : children}
      </button>
      {confirmText && (
        <ConfirmDialog
          text={asking ? confirmText : null}
          confirmLabel={typeof children === "string" ? children : "Jah"}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            // requestSubmit runs the form's server action without firing this button's click again.
            button.current?.form?.requestSubmit(button.current);
          }}
        />
      )}
    </>
  );
}
