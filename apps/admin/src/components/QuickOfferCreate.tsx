import { useState, type FormEvent } from "react";
import { Zap } from "lucide-react";
import { DISCOUNT_RULES, DiscountMode, OfferCategory, closingTimeAt, type Business } from "@apetite/shared";
import { offersApi } from "../api/offers";
import { ApiError } from "../api/client";
import { computeNetPayout, isInTrial } from "../utils/commission";
import { ChoiceGroup } from "./ChoiceGroup";
import { DiscountRangeAlert, discountRangeProblem } from "./DiscountRangeAlert";
import { OfferPhotoField } from "./OfferPhotoField";
import { FoodInfoFields, type FoodInfoSuggestion } from "./FoodInfoFields";
import { EMPTY_FOOD_INFO, foodInfoError, foodInfoRequest, toLocalInput, type FoodInfoState } from "../utils/foodInfo";

interface QuickOfferCreateProps {
  business: Business;
  onCreated: () => void;
  foodSuggestions?: FoodInfoSuggestion[];
}

/**
 * Самая частая рутина заведения — не полная форма (категория/описание/статус),
 * а 4 поля, которые меняются каждый день: название, цена, скидка, вес.
 * Остальное — сознательные дефолты (категория "Еда", 1 шт, самовывоз в
 * ближайшие 2 часа) — их всегда можно донастроить через "Изменить" в таблице.
 */
export function QuickOfferCreate({ business, onCreated, foodSuggestions }: QuickOfferCreateProps) {
  const [title, setTitle] = useState("");
  const [priceRub, setPriceRub] = useState("");
  const [discountPercent, setDiscountPercent] = useState(String(DISCOUNT_RULES.DEFAULT_BASE_PERCENT));
  const [weightKg, setWeightKg] = useState("");
  const [discountMode, setDiscountMode] = useState<DiscountMode>(DiscountMode.DYNAMIC);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justCreated, setJustCreated] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  // Быстрое создание = «самовывоз в ближайшие 2 часа»: конец окна один и тот же, от него считается срок годности по умолчанию.
  const quickPickupEnd = () => toLocalInput(new Date(Date.now() + 2 * 60 * 60 * 1000));
  const [foodInfo, setFoodInfo] = useState<FoodInfoState>(() => EMPTY_FOOD_INFO(quickPickupEnd()));

  // Цена на витрине (то, что платит покупатель) — из неё же считаем, сколько реально
  // упадёт на счёт заведения после удержания комиссии платформы (см. utils/commission.ts).
  const price = Number(priceRub);
  const discount = Number(discountPercent);
  const displayPrice = price > 0 && discount >= 0 ? Math.round(price * (1 - discount / 100) * 100) / 100 : null;
  const netPayout = displayPrice !== null ? computeNetPayout(displayPrice, business) : null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const discountProblem = discountRangeProblem(discountPercent);
    if (discountProblem) {
      setError(discountProblem);
      return;
    }
    const foodError = foodInfoError(OfferCategory.FOOD, foodInfo, toLocalInput(new Date(Date.now() + 2 * 60 * 60 * 1000)));
    if (foodError) {
      setError(foodError);
      return;
    }
    // «Самовывоз в ближайшие 2 часа», но не позже закрытия: часы работы заведения — жёсткая граница.
    const nowMs = Date.now();
    let endMs = nowMs + 2 * 60 * 60 * 1000;
    if (business.workingHours) {
      const closing = closingTimeAt(business.workingHours, business.timezone, nowMs);
      if (closing === null) {
        setError(`Сейчас заведение закрыто — быстрое предложение «на ближайшие 2 часа» недоступно. Создайте оффер на время работы через «+ Новый оффер».`);
        return;
      }
      endMs = Math.min(endMs, closing);
      if (endMs - nowMs < 15 * 60_000) {
        setError("До закрытия меньше 15 минут — предложение не успеют забрать. Создайте оффер на завтра через «+ Новый оффер».");
        return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      const now = new Date(nowMs);
      const pickupEnd = new Date(endMs);
      await offersApi.create({
        businessId: business.id,
        title,
        category: OfferCategory.FOOD,
        originalPriceRub: Number(priceRub),
        baseDiscountPercent: Number(discountPercent),
        discountMode,
        weightKg: Number(weightKg),
        quantityTotal: 1,
        pickupStart: now.toISOString(),
        pickupEnd: pickupEnd.toISOString(),
        ...foodInfoRequest(OfferCategory.FOOD, foodInfo),
        ...(imageUrl ? { imageUrl } : {}),
      });
      setTitle("");
      setPriceRub("");
      setDiscountPercent(String(DISCOUNT_RULES.DEFAULT_BASE_PERCENT));
      setWeightKg("");
      setImageUrl(null);
      setFoodInfo(EMPTY_FOOD_INFO(quickPickupEnd()));
      setJustCreated(true);
      setTimeout(() => setJustCreated(false), 2500);
      onCreated();
    } catch (submitError) {
      setError(submitError instanceof ApiError ? submitError.message : "Не удалось создать оффер");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="card" style={quickCardStyle}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        <Zap size={18} strokeWidth={2.2} color="var(--color-ember)" aria-hidden="true" style={{ flexShrink: 0, marginTop: 3 }} />
        <div>
          <p style={{ fontFamily: "var(--font-display)", fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>Быстрое создание</p>
          <p style={{ fontSize: 13, color: "var(--color-text-muted)", marginTop: 4, maxWidth: 640, lineHeight: 1.45 }}>
            Категория «Еда», 1 шт, самовывоз в ближайшие 2 часа — остальное поменяешь при необходимости. Состав и аллергены обязательны: покупатель видит их до оплаты
          </p>
        </div>
      </div>

      <div style={rowStyle}>
        <div className="field" style={{ flex: "2 1 200px" }}>
          <label htmlFor="quick-title">Название</label>
          <input
            id="quick-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Например: Сет роллов дня"
            required
          />
        </div>
        <div className="field" style={{ flex: "1 1 110px" }}>
          <label htmlFor="quick-price">Цена, ₽</label>
          <input
            id="quick-price"
            type="number"
            min={1}
            step="0.01"
            value={priceRub}
            onChange={(event) => setPriceRub(event.target.value)}
            required
          />
        </div>
        <div className="field" style={{ flex: "1 1 110px" }}>
          <label htmlFor="quick-discount">Скидка, %</label>
          <input
            id="quick-discount"
            type="number"
            min={DISCOUNT_RULES.MIN_BASE_PERCENT}
            max={DISCOUNT_RULES.MAX_PERCENT}
            step="1"
            value={discountPercent}
            onChange={(event) => setDiscountPercent(event.target.value)}
            required
          />
        </div>
        <div style={{ flex: "2 1 300px" }}>
          <ChoiceGroup
            id="quick-mode"
            label="Как меняется"
            value={discountMode}
            onChange={setDiscountMode}
            options={[
              { value: DiscountMode.DYNAMIC, label: "Растёт к концу" },
              { value: DiscountMode.FIXED, label: "Фиксированная" },
            ]}
          />
        </div>
        <div className="field" style={{ flex: "1 1 100px" }}>
          <label htmlFor="quick-weight">Вес, кг</label>
          <input
            id="quick-weight"
            type="number"
            min={0.01}
            step="0.01"
            value={weightKg}
            onChange={(event) => setWeightKg(event.target.value)}
            required
          />
        </div>
        <button className="btn btn-primary" type="submit" disabled={saving || photoBusy} style={{ flex: "0 0 auto", alignSelf: "flex-end" }}>
          {saving ? "Публикуем..." : photoBusy ? "Загружаем фото..." : justCreated ? "Готово ✓" : "Опубликовать"}
        </button>
      </div>

      <DiscountRangeAlert value={discountPercent} />

      <FoodInfoFields idPrefix="quick" category={OfferCategory.FOOD} value={foodInfo} onChange={setFoodInfo} pickupEnd={quickPickupEnd()} compact suggestions={foodSuggestions} />

      <OfferPhotoField value={imageUrl} onChange={setImageUrl} category={OfferCategory.FOOD} title={title} compact onBusyChange={setPhotoBusy} />

      {displayPrice !== null && netPayout !== null ? (
        <p style={{ fontSize: 13, color: "var(--color-text-muted)" }}>
          Цена на витрине: <strong style={{ color: "var(--color-text)" }}>{displayPrice.toFixed(0)} ₽</strong>
          {" · "}
          {isInTrial(business) ? (
            <>
              Ты получишь <strong style={{ color: "var(--color-primary)" }}>{netPayout.toFixed(0)} ₽</strong> — пробный
              период, комиссия не удерживается
            </>
          ) : (
            <>
              Ты получишь <strong style={{ color: "var(--color-primary)" }}>{netPayout.toFixed(0)} ₽</strong> за вычетом
              комиссии платформы {business.commissionPercent}%
            </>
          )}
        </p>
      ) : null}

      {error ? <p className="form-error">{error}</p> : null}
    </form>
  );
}

const quickCardStyle = {
  padding: "24px 26px 26px",
  display: "flex",
  flexDirection: "column" as const,
  gap: 18,
};

const rowStyle = {
  display: "flex",
  gap: 12,
  flexWrap: "wrap" as const,
  alignItems: "flex-end",
};
