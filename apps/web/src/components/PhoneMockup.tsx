import { useEffect, useState, type CSSProperties } from "react";
import { UtensilsCrossed, Croissant, Flower2, ShoppingBasket, Clock, Bell, type LucideIcon } from "lucide-react";
import { OfferCategory, getTimeLeft, getUrgencyRatio, heatColor, heatInk, type NearbyOffer } from "@apetite/shared";
import { offersApi } from "../api/offers";
import { resolveAssetUrl } from "../api/client";
import { useClock } from "../hooks/useClock";
import { LeafletMapView } from "./LeafletMapView";
import { FireIcon } from "./FireIcon";

/** Та же раскладка по категориям, что в OffersRibbon/мобильном OfferCard — если у оффера
    нет реального фото (imageUrl), показываем тинт-плашку с иконкой категории, а не заглушку. */
const CATEGORY_ICON: Record<OfferCategory, LucideIcon> = {
  [OfferCategory.FOOD]: UtensilsCrossed,
  [OfferCategory.BAKERY]: Croissant,
  [OfferCategory.FLOWERS]: Flower2,
  [OfferCategory.GROCERIES]: ShoppingBasket,
};

/** "2 ч 15 мин" / "40 мин" — тот же формат, что offerCard.timeLeftHours/timeLeftMinutes в mobile. */
function formatTimeLeft(pickupEnd: string): string {
  const timeLeft = getTimeLeft(pickupEnd);
  if (timeLeft.isPast) return "Забор завершён";
  return timeLeft.hours > 0 ? `${timeLeft.hours} ч ${timeLeft.minutes} мин` : `${timeLeft.minutes} мин`;
}

/**
 * Центр карты мокапа — сейчас всегда Петербург (единственный пилотный регион),
 * но вынесен в константу, а не зашит в JSX: когда сервис откроется в новых
 * городах, здесь достаточно будет подставить центр по геопозиции посетителя
 * (или выбранному им региону) вместо жёсткого SPB_CENTER — LeafletMapView уже
 * принимает center пропом именно ради этого.
 */
const SPB_CENTER = { lat: 59.9311, lng: 30.3609 };
const MAP_ZOOM = 14;
const RADIUS_KM = 20;
const PIN_COUNT = 4;
/**
 * Карта в мокапе показывает один кадр (SPB_CENTER, зум 14) — это примерно 1,2 × 2,4 км, из них нижняя часть
 * закрыта шторкой. Оффер за пределами кадра давал маркер вообще без пина в кадре (реальный баг: пустая карта),
 * а при дрейфе камеры (см. LeafletMapView) пины у самого края уезжали бы за него. Поэтому берём только офферы
 * из «безопасного» прямоугольника вокруг центра — с запасом на размах дрейфа.
 */
const FRAME_HALF_WIDTH_KM = 0.45;
const FRAME_HALF_HEIGHT_KM = 0.75;
const KM_PER_LAT_DEGREE = 111;

function isInsideFrame(offer: Pick<NearbyOffer, "businessLat" | "businessLng">): boolean {
  const dyKm = (offer.businessLat - SPB_CENTER.lat) * KM_PER_LAT_DEGREE;
  const dxKm = (offer.businessLng - SPB_CENTER.lng) * KM_PER_LAT_DEGREE * Math.cos((SPB_CENTER.lat * Math.PI) / 180);
  return Math.abs(dxKm) <= FRAME_HALF_WIDTH_KM && Math.abs(dyKm) <= FRAME_HALF_HEIGHT_KM;
}
/** Порог "горящей" скидки — тот же, что и в ленте предложений (OffersRibbon). */
const HOT_DISCOUNT_THRESHOLD = 60;

/**
 * Взвешенная выборка без повторов: офферы со скидкой 50%+ примерно в 4 раза
 * вероятнее попадут в отобранные N, чем более скромные — карта должна в первую
 * очередь хвастаться самым горячим, а не быть равномерным срезом витрины.
 */
function weightedSample(offers: NearbyOffer[], count: number): NearbyOffer[] {
  const pool = [...offers];
  const picked: NearbyOffer[] = [];

  while (picked.length < count && pool.length > 0) {
    const weights = pool.map((offer) => (offer.discountPercent >= 50 ? 4 : 1));
    const total = weights.reduce((sum, w) => sum + w, 0);
    let roll = Math.random() * total;
    let index = 0;
    for (; index < weights.length - 1; index++) {
      roll -= weights[index];
      if (roll <= 0) break;
    }
    picked.push(pool[index]);
    pool.splice(index, 1);
  }

  return picked;
}

/**
 * Макет телефона с картой предложений — и карта, и пины теперь настоящие:
 * OpenStreetMap-тайлы через Leaflet (см. LeafletMapView), маркеры стоят на
 * реальных координатах заведений, карточки нижней панели — реальные активные
 * офферы (GET /offers/nearby), не выдуманные строки. Выборка рандомная при
 * каждой загрузке страницы, но взвешена в пользу скидок 50%+ (см. weightedSample).
 */
export function PhoneMockup() {
  const [expanded, setExpanded] = useState(false);
  const [offers, setOffers] = useState<NearbyOffer[] | null>(null);
  const clock = useClock();

  useEffect(() => {
    let cancelled = false;
    offersApi
      .nearby({ ...SPB_CENTER, radiusKm: RADIUS_KM })
      .then((data) => {
        const inFrame = data.filter(isInsideFrame);
        // Нет ни одного оффера в кадре — берём ближайшие к центру: лучше пины у края, чем пустая карта.
        const pool = inFrame.length > 0 ? inFrame : [...data].sort((x, y) => x.distanceKm - y.distanceKm);
        if (!cancelled) setOffers(weightedSample(pool, PIN_COUNT));
      })
      .catch(() => {
        // Витрина недоступна (backend не поднят и т.п.) — тихо остаёмся с пустой
        // картой, это декоративный мокап на лендинге, а не рабочий экран.
        if (!cancelled) setOffers([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const hotOffer = offers?.reduce<NearbyOffer | null>(
    (hottest, offer) => (!hottest || offer.discountPercent > hottest.discountPercent ? offer : hottest),
    null
  );

  return (
    <div style={frameStyle}>
      {/* Боковые кнопки сидят заподлицо с гранью корпуса — как у плоского титанового обода. */}
      <div style={{ ...sideButtonStyle, left: -2.5, top: 92, height: 22 }} />
      <div style={{ ...sideButtonStyle, left: -2.5, top: 128, height: 40 }} />
      <div style={{ ...sideButtonStyle, left: -2.5, top: 178, height: 40 }} />
      <div style={{ ...sideButtonStyle, right: -2.5, top: 146, height: 68 }} />

      <div style={islandStyle}>
        <div style={cameraDotStyle} />
      </div>

      <div style={screenStyle}>
        {/* настоящая карта (OSM/Leaflet): жесты отключены, но камера плавно дрейфует — экран «живой» */}
        <LeafletMapView center={SPB_CENTER} zoom={MAP_ZOOM} offers={offers ?? []} drift />

        {/* лёгкий блик стекла поверх экрана */}
        <div style={glassGlareStyle} />

        {/* статус-бар: время слева, сигнал и батарея справа — по бокам от островка */}
        <div style={statusBarStyle} aria-hidden="true">
          <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{clock}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <svg width="15" height="10" viewBox="0 0 15 10" fill="currentColor">
              <rect x="0" y="6.5" width="2.4" height="3.5" rx="0.8" />
              <rect x="4" y="4.5" width="2.4" height="5.5" rx="0.8" />
              <rect x="8" y="2.2" width="2.4" height="7.8" rx="0.8" />
              <rect x="12" y="0" width="2.4" height="10" rx="0.8" />
            </svg>
            <svg width="22" height="10" viewBox="0 0 22 10" fill="none">
              <rect x="0.5" y="0.5" width="18" height="9" rx="2.6" stroke="currentColor" opacity="0.45" />
              <rect x="2" y="2" width="12.5" height="6" rx="1.4" fill="currentColor" />
              <rect x="19.6" y="3.3" width="1.6" height="3.4" rx="0.8" fill="currentColor" opacity="0.45" />
            </svg>
          </span>
        </div>

        {/* хедер экрана приложения — лого на стеклянном чипе, а не голым
            текстом прямо на карте: под разными тайлами оно иначе то тонет,
            то спорит с дорогами на заднем плане. */}
        <div style={appHeaderStyle}>
          <span style={wordmarkChipStyle}>
            <span style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 14, color: "var(--color-primary)" }}>
              Appetite
            </span>
          </span>
          <div style={bellDotStyle}>
            <Bell size={13} strokeWidth={2.2} color="var(--color-ink)" aria-hidden="true" />
          </div>
        </div>

        {/* bottom sheet — кликабельно */}
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          style={{ ...sheetStyle, height: expanded ? 276 : 128 }}
          aria-expanded={expanded}
          aria-label={expanded ? "Свернуть список предложений" : "Показать все предложения"}
          disabled={!offers?.length}
        >
          <div style={handleStyle} />
          <div style={sheetHeaderRow}>
            <span style={{ fontSize: 13, fontWeight: 800, color: "var(--color-ink)" }}>Рядом сейчас</span>
            <span style={{ fontSize: 11, fontWeight: 700, color: "var(--color-primary)" }}>
              {expanded ? "Свернуть" : "Все"}
            </span>
          </div>

          {expanded ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: "0 14px 22px" }}>
              {offers?.map((offer) => (
                <MiniCard
                  key={offer.id}
                  title={offer.title}
                  businessName={offer.businessName}
                  category={offer.category}
                  imageUrl={offer.imageUrl}
                  pickupEnd={offer.pickupEnd}
                  price={`${(offer.discountedPrice / 100).toFixed(0)} ₽`}
                  discount={`−${offer.discountPercent}%`}
                  hot={offer.discountPercent >= HOT_DISCOUNT_THRESHOLD}
                />
              ))}
            </div>
          ) : hotOffer ? (
            <div style={miniCardRow}>
              <MiniCard
                title={hotOffer.title}
                businessName={hotOffer.businessName}
                category={hotOffer.category}
                imageUrl={hotOffer.imageUrl}
                pickupEnd={hotOffer.pickupEnd}
                price={`${(hotOffer.discountedPrice / 100).toFixed(0)} ₽`}
                discount={`−${hotOffer.discountPercent}%`}
                hot={hotOffer.discountPercent >= HOT_DISCOUNT_THRESHOLD}
                wide
              />
            </div>
          ) : null}
        </button>

        {/* индикатор «домой» */}
        <div style={homeBarStyle} aria-hidden="true" />
      </div>
    </div>
  );
}

function MiniCard({
  title,
  businessName,
  category,
  imageUrl,
  pickupEnd,
  price,
  discount,
  hot,
  wide,
}: {
  title: string;
  businessName: string;
  category: OfferCategory;
  imageUrl?: string | null;
  pickupEnd: string;
  price: string;
  discount: string;
  hot?: boolean;
  wide?: boolean;
}) {
  const CategoryIcon = CATEGORY_ICON[category];
  const ratio = getUrgencyRatio(getTimeLeft(pickupEnd));
  const timeColor = heatInk(ratio, "light", "#12100d");
  const timeAccent = heatColor(ratio, "light");

  return (
    <div
      style={{
        background: "var(--color-surface-elevated)",
        border: `1.5px solid ${hot ? "var(--color-danger)" : "var(--color-border)"}`,
        borderRadius: 12,
        padding: "8px 10px",
        textAlign: "left",
        width: wide ? "100%" : undefined,
        overflow: "hidden",
        display: "flex",
        gap: 8,
      }}
    >
      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: 9,
          flexShrink: 0,
          overflow: "hidden",
          background: "var(--color-primary-soft)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {imageUrl ? (
          <img src={resolveAssetUrl(imageUrl) ?? undefined} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <CategoryIcon size={15} strokeWidth={1.8} color="var(--color-primary)" aria-hidden="true" />
        )}
      </div>

      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: "var(--color-ink)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {title}
          </span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
              fontSize: 9.5,
              fontWeight: 800,
              color: "#fff",
              background: hot ? "var(--color-danger)" : "var(--color-primary)",
              borderRadius: 999,
              padding: "1px 6px",
              flexShrink: 0,
            }}
          >
            {hot ? <FireIcon size={9} /> : null}
            {discount}
          </span>
        </div>

        <div
          style={{
            fontSize: 9.5,
            fontWeight: 600,
            color: "var(--color-ink-muted)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            marginTop: 1,
          }}
        >
          {businessName}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 3, gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: "var(--color-primary)" }}>{price}</span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 2,
              fontSize: 9,
              fontWeight: 700,
              color: timeColor,
              flexShrink: 0,
            }}
          >
            <Clock size={10} strokeWidth={2.2} color={timeAccent} aria-hidden="true" />
            {formatTimeLeft(pickupEnd)}
          </span>
        </div>
      </div>
    </div>
  );
}

const frameStyle: CSSProperties = {
  width: "100%",
  aspectRatio: "280 / 580",
  // Плоский титановый обод: тонкая светлая грань + тёмный корпус, узкие равные рамки экрана (как у iPhone 15/16 Pro).
  background: "linear-gradient(155deg, #4a4b4f 0%, #1b1b1d 38%, #0b0b0c 100%)",
  borderRadius: 52,
  padding: 6,
  boxShadow:
    "0 0 0 1.5px #5b5c61, 0 0 0 3px #17171a, 0 40px 70px -10px rgba(18,16,13,0.45), 0 2px 0 rgba(255,255,255,0.12) inset",
  position: "relative",
};

const sideButtonStyle: CSSProperties = {
  position: "absolute",
  width: 3,
  background: "linear-gradient(90deg, #2b2c2f, #5b5c61)",
  borderRadius: 2,
};

const islandStyle: CSSProperties = {
  position: "absolute",
  top: 17,
  left: "50%",
  transform: "translateX(-50%)",
  width: 70,
  height: 20,
  background: "#000",
  borderRadius: 999,
  zIndex: 3,
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  paddingRight: 6,
};

const cameraDotStyle: CSSProperties = {
  width: 7,
  height: 7,
  borderRadius: "50%",
  background: "radial-gradient(circle at 35% 35%, #26405a, #05080b 70%)",
};

const screenStyle: CSSProperties = {
  position: "relative",
  width: "100%",
  height: "100%",
  borderRadius: 46,
  overflow: "hidden",
  background: "var(--color-background)",
  boxShadow: "0 0 0 1px rgba(0,0,0,0.5)",
};

const statusBarStyle: CSSProperties = {
  position: "absolute",
  top: 15,
  left: 26,
  right: 24,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  fontSize: 11,
  color: "#12100d",
  zIndex: 2,
  pointerEvents: "none",
};

const homeBarStyle: CSSProperties = {
  position: "absolute",
  bottom: 6,
  left: "50%",
  transform: "translateX(-50%)",
  width: 84,
  height: 4,
  borderRadius: 999,
  background: "var(--color-ink-muted)",
  zIndex: 2,
  pointerEvents: "none",
};

const glassGlareStyle: CSSProperties = {
  position: "absolute",
  inset: 0,
  background: "linear-gradient(115deg, transparent 42%, rgba(255,255,255,0.10) 50%, transparent 58%)",
  pointerEvents: "none",
};

const appHeaderStyle: CSSProperties = {
  position: "absolute",
  top: 48,
  left: 16,
  right: 16,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  zIndex: 1,
};

const wordmarkChipStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  padding: "5px 12px",
  borderRadius: 999,
  background: "rgba(255, 253, 249, 0.75)",
  backdropFilter: "blur(8px)",
  boxShadow: "0 2px 8px rgba(18,16,13,0.12)",
};

const bellDotStyle: CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: "50%",
  background: "rgba(255, 253, 249, 0.75)",
  backdropFilter: "blur(8px)",
  boxShadow: "0 2px 8px rgba(18,16,13,0.12)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const sheetStyle: CSSProperties = {
  position: "absolute",
  left: 0,
  right: 0,
  bottom: 0,
  background: "var(--color-surface-elevated)",
  borderRadius: "20px 20px 0 0",
  boxShadow: "0 -6px 20px rgba(18,16,13,0.12)",
  transition: "height 0.35s cubic-bezier(0.22,1,0.36,1)",
  overflow: "hidden",
  border: "none",
  padding: 0,
  cursor: "pointer",
  font: "inherit",
  display: "block",
  width: "100%",
};

const handleStyle: CSSProperties = {
  width: 28,
  height: 3,
  borderRadius: 999,
  background: "var(--color-border)",
  margin: "8px auto 6px",
};

const sheetHeaderRow: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "0 14px 10px",
};

const miniCardRow: CSSProperties = {
  padding: "0 14px 22px",
};
