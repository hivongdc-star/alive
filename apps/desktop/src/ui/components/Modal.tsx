import React from "react";

export function Modal({
  open,
  title,
  children,
  onClose
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-30 bg-black/25 p-4">
      <div className="mx-auto mt-10 max-w-md">
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <div className="text-base font-semibold">{title}</div>
            <button className="text-sm underline text-black/60" onClick={onClose}>
              Close
            </button>
          </div>
          <div className="mt-4">{children}</div>
        </div>
      </div>
    </div>
  );
}
