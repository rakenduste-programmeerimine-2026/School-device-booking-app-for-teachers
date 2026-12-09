"use client";

import { useEffect, useRef } from "react";

type Props = {
  // The question; the dialog stays closed while it is null.
  text: string | null;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

// window.confirm cannot be styled, shows the site address and reads poorly on phones.
// The native <dialog> keeps focus inside, and Escape fires its cancel event.
export function ConfirmDialog({ text, confirmLabel, onConfirm, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // The button that opened the dialog, so keyboard users land back on it.
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (text && !element.open) {
      opener.current = document.activeElement as HTMLElement | null;
      element.showModal();
    } else if (!text && element.open) {
      element.close();
      opener.current?.focus();
    }
  }, [text]);

  return (
    <dialog
      ref={dialog}
      // Escape: stop the browser closing it on its own, so state and focus stay in step.
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="m-auto max-w-sm rounded border p-4 backdrop:bg-black/40"
    >
      <p>{text}</p>
      <div className="mt-4 flex justify-end gap-2">
        {/* Cancel first and focused by default, so Enter does not delete by accident. */}
        <button type="button" autoFocus className="rounded border px-3 py-1" onClick={onCancel}>
          Loobu
        </button>
        <button type="button" className="rounded border px-3 py-1 text-red-700" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
