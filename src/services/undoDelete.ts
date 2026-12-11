export type UndoDeleteRequest = {
  message: string;
  undo: () => void | Promise<void>;
  duration?: number;
  userId?: string;
};

export const UNDO_DELETE_EVENT = "studelyx:undo-delete";

export function offerUndoDelete(request: UndoDeleteRequest) {
  window.dispatchEvent(
    new CustomEvent<UndoDeleteRequest>(UNDO_DELETE_EVENT, { detail: request }),
  );
}
