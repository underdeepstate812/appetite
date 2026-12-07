import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";

/** Предупреждение под полем: тёплая плашка ember без рамки. Показывается сразу, пока владелец вводит, а не только при отправке формы. */
export function FieldAlert({ children, testId, role = "alert" }: { children: ReactNode; testId?: string; role?: "alert" | "status" }) {
  return (
    <p className="field-alert" role={role} data-testid={testId}>
      <TriangleAlert size={16} strokeWidth={2.2} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
