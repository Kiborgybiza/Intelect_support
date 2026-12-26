import { Bell, ChevronRight, Heart, Star } from "lucide-react";
import type { RankedOffer } from "@contracts/shopping";
import { money } from "@/lib/api";

type Props = {
  offer: RankedOffer;
  onDetails: (offer: RankedOffer) => void;
  onSave: (offer: RankedOffer) => void;
};

export function OfferCard({ offer, onDetails, onSave }: Props) {
  return (
    <article className={`offer-card ${offer.recommended ? "is-recommended" : ""}`}>
      <div className="offer-main">
        <div className="offer-store-line">
          <strong>{offer.store}</strong>
          {offer.recommended && <span className="tag tag-accent">Рекомендуем</span>}
          {!offer.inStock && <span className="tag">Нет в наличии</span>}
        </div>
        <button className="product-link" onClick={() => onDetails(offer)}>{offer.productName}</button>
        <div className="offer-meta">
          <span>{offer.pickup === "pickup" ? "ПВЗ" : offer.pickup === "both" ? "Курьер или ПВЗ" : offer.pickup === "courier" ? "Курьер" : "Способ не указан"}</span>
          <span>{offer.rating === null ? "Рейтинг не указан" : <><Star size={14} aria-hidden="true" /> {offer.rating} · {offer.reviewCount ?? "—"} отзывов</>}</span>
        </div>
      </div>
      <div className="offer-price">
        <span className="field-caption">Товар</span>
        <strong>{money(offer.price)}</strong>
        <span>Доставка: {offer.deliveryCost === null ? "не указано" : offer.deliveryCost === 0 ? "бесплатно" : money(offer.deliveryCost)}</span>
      </div>
      <div className="offer-total">
        <span className="field-caption">Полная стоимость</span>
        <strong>{money(offer.fullCost)}</strong>
        <span>{offer.deliveryDays === null ? "Срок не указан" : `${offer.deliveryDays} дн.`}</span>
      </div>
      <div className="offer-actions">
        <button className="icon-button" onClick={() => onSave(offer)} aria-label={`Сохранить ${offer.productName} в избранное`} title="В избранное"><Heart size={20} /></button>
        <button className="button button-small" onClick={() => onDetails(offer)}>Условия <ChevronRight size={17} /></button>
      </div>
      <div className="offer-footnote"><Bell size={13} /> Источник: {offer.store} · демонстрационные данные</div>
    </article>
  );
}
