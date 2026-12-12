import { useLayoutEffect, useRef, type ReactNode } from "react";

/** Native modal stacking keeps focus in the top sheet, including a nested confirmation. */
export function Modal({
  titleId,
  onClose,
  children,
  className = "",
}: {
  titleId: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`glass-sheet ${className}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          onClose();
      }}
    >
      {children}
    </dialog>
  );
}

export function Confirm({
  title,
  message,
  action,
  onConfirm,
  onClose,
}: {
  title: string;
  message: string;
  action: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal titleId="confirm-title" className="confirm-sheet" onClose={onClose}>
      <h2 className="sheet-title" id="confirm-title">
        {title}
      </h2>
      <p className="editorial-sub">{message}</p>
      <div className="confirm-actions">
        <button
          data-testid="button-cancel-confirmation"
          className="glass-ghost"
          type="button"
          onClick={onClose}
        >
          Cancel
        </button>
        <button
          data-testid="button-confirm-change"
          className="glass-primary"
          type="button"
          onClick={onConfirm}
        >
          {action}
        </button>
      </div>
    </Modal>
  );
}
