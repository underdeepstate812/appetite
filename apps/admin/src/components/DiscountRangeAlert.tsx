import { DISCOUNT_RULES } from "@apetite/shared";
import { TriangleAlert } from "lucide-react";

/** Подсказка-предупреждение под полем скидки: показывается сразу, пока владелец печатает, а не только при отправке формы. */
export function discountRangeProblem(value: string | number): string | null {
  if (value === "" || value === null) return null;
  const percent = Number(value);
  if (!Number.isFinite(percent)) return null;
  if (percent < DISCOUNT_RULES.MIN_BASE_PERCENT) {
    return `Скидка не может быть меньше ${DISCOUNT_RULES.MIN_BASE_PERCENT}%: она должна покрывать комиссию платформы и делать оффер заметно выгоднее обычной цены.`;
  }
  if (percent > DISCOUNT_RULES.MAX_PERCENT) {
    return `Скидка не может быть больше ${DISCOUNT_RULES.MAX_PERCENT}%: это потолок платформы, до него же доходит автоматический рост к концу самовывоза.`;
  }
  return null;
}

export function DiscountRangeAlert({ value }: { value: string | number }) {
  const problem = discountRangeProblem(value);
  if (!problem) return null;
  return (
    <p className="field-alert" role="alert" data-testid="discount-range-alert">
      <TriangleAlert size={16} strokeWidth={2.2} aria-hidden="true" />
      {problem}
    </p>
  );
}
