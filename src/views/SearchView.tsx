import { useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, ArrowDownUp, Check, ChevronDown, LoaderCircle, Search, ShieldCheck, SlidersHorizontal, Sparkles, Truck, X } from "lucide-react";
import { PRIORITIES, type Priority, type RankedOffer, type SearchResponse, type User } from "@contracts/shopping";
import { apiFetch, dateTime, money } from "@/lib/api";
import { OfferCard } from "@/components/OfferCard";

const priorityLabels: Record<Priority, string> = { price: "Минимальная цена", speed: "Быстрая доставка", reliability: "Надёжный продавец", warranty: "Гарантия", returns: "Возврат" };
const examples = ["Смартфон 256 ГБ до 80000 ₽, важна гарантия", "Кроссовки 42 размера до 10000 ₽ с быстрой доставкой", "Стиральная машина до 40000 ₽ от надёжного продавца"];

type Props = {
  user: User | null;
  onRequireAuth: () => void;
  onToast: (message: string) => void;
  onOpenOffer: (offer: RankedOffer) => void;
};

export function SearchView({ user, onRequireAuth, onToast, onOpenOffer }: Props) {
  const [query, setQuery] = useState(() => localStorage.getItem("smart-query") ?? "");
  const [region, setRegion] = useState(() => localStorage.getItem("smart-region") ?? "Екатеринбург");
  const [priorities, setPriorities] = useState<Priority[]>([]);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sort, setSort] = useState("recommended");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [budgetOnly, setBudgetOnly] = useState(false);
  const [pickupOnly, setPickupOnly] = useState(false);
  const [knownDeliveryOnly, setKnownDeliveryOnly] = useState(false);
  const [simulateError, setSimulateError] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  async function performSearch(value?: string) {
    const searchQuery = value ?? query;
    if (searchQuery.trim().length < 2) { setError("Опишите товар хотя бы двумя символами"); return; }
    setLoading(true); setError(""); setQuery(searchQuery);
    localStorage.setItem("smart-query", searchQuery);
    localStorage.setItem("smart-region", region);
    try {
      const response = await apiFetch<SearchResponse>("/search", { method: "POST", body: JSON.stringify({ query: searchQuery, region, priorities, simulateSourceError: simulateError }) });
      setResult(response);
      setBudgetOnly(Boolean(response.request.budget));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Поиск временно недоступен"); }
    finally { setLoading(false); }
  }

  function submit(event: FormEvent) { event.preventDefault(); void performSearch(); }
  function togglePriority(priority: Priority) {
    setPriorities((current) => current.includes(priority) ? current.filter((item) => item !== priority) : [...current, priority]);
  }

  const visibleOffers = useMemo(() => {
    if (!result) return [];
    const filtered = result.offers.filter((offer) => {
      if (inStockOnly && !offer.inStock) return false;
      if (pickupOnly && !offer.pickupAvailable) return false;
      if (knownDeliveryOnly && (offer.deliveryCost === null || offer.deliveryDays === null)) return false;
      if (budgetOnly && result.request.budget && (offer.fullCost === null || offer.fullCost > result.request.budget)) return false;
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sort === "price") return (a.fullCost ?? a.price) - (b.fullCost ?? b.price);
      if (sort === "days") return (a.deliveryDays ?? 999) - (b.deliveryDays ?? 999);
      if (sort === "rating") return (b.rating ?? 0) - (a.rating ?? 0);
      return b.score - a.score;
    });
  }, [result, sort, inStockOnly, pickupOnly, knownDeliveryOnly, budgetOnly]);

  async function save(offer: RankedOffer) {
    if (!user) { onRequireAuth(); return; }
    try { await apiFetch("/favorites", { method: "POST", body: JSON.stringify({ offerId: offer.id }) }); onToast("Товар сохранён в избранное"); }
    catch (reason) { onToast(reason instanceof Error ? reason.message : "Не удалось сохранить товар"); }
  }

  return (
    <main id="main-content">
      <section className="search-hero">
        <div className="hero-heading">
          <div><span className="section-index">ПОИСК / СРАВНЕНИЕ / ВЫБОР</span><h1>Один запрос.<br />Все условия покупки.</h1></div>
          <p>Опишите товар обычной фразой. Система сравнит цену, доставку, рейтинг, гарантию и возврат — и объяснит рекомендацию.</p>
        </div>
        <form className="search-form" onSubmit={submit}>
          <label htmlFor="shopping-query">Что вы хотите найти?</label>
          <div className="search-input-row">
            <Search aria-hidden="true" />
            <input id="shopping-query" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Например: смартфон 256 ГБ до 80000 ₽, важна гарантия" autoComplete="off" />
            {query && <button type="button" className="clear-search" onClick={() => setQuery("")} aria-label="Очистить запрос"><X size={18} /></button>}
            <button className="button button-primary search-submit" disabled={loading}>{loading ? <LoaderCircle className="spin" /> : "Найти варианты"}</button>
          </div>
          <div className="search-secondary">
            <label>Регион<input value={region} onChange={(e) => setRegion(e.target.value)} minLength={2} required /></label>
            <span>Оплата и заказ — только на сайте продавца</span>
          </div>
        </form>
        <div className="example-row" aria-label="Примеры запросов">
          {examples.map((example, index) => <button key={example} onClick={() => void performSearch(example)}>{["Электроника", "Одежда", "Бытовая техника"][index]} <span>↗</span></button>)}
        </div>
      </section>

      {error && <div className="state-banner error-banner" role="alert"><AlertTriangle />{error}<button onClick={() => void performSearch()}>Повторить</button></div>}
      {loading && <div className="loading-state" role="status"><LoaderCircle className="spin" /><div><strong>Собираем и нормализуем предложения</strong><p>Проверяем условия и рассчитываем полную стоимость…</p></div></div>}

      {!loading && result && (
        <section className="results-shell">
          <div className="results-topline">
            <div><span className="section-index">РЕЗУЛЬТАТЫ ЗАПРОСА</span><h2>{result.request.product ?? "Нужно уточнение"}</h2></div>
            <div className="result-stats"><strong>{visibleOffers.length}</strong><span>из {result.offers.length} предложений</span><small>{result.durationMs} мс · {dateTime(result.fetchedAt)}</small></div>
          </div>
          {result.sources.some((source) => source.status === "error") && <div className="state-banner warning-banner"><AlertTriangle />Один источник недоступен. Показан неполный результат без остановки поиска.</div>}
          {result.clarification ? <div className="empty-state"><Search size={32} /><h3>Нужен ещё один штрих</h3><p>{result.clarification}</p><button className="button" onClick={() => document.getElementById("shopping-query")?.focus()}>Изменить запрос</button></div> : (
            <div className="dashboard-grid">
              <aside className={`filter-panel ${filtersOpen ? "mobile-open" : ""}`}>
                <button className="filter-mobile-toggle" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}><SlidersHorizontal size={18} /> Приоритеты и фильтры <ChevronDown size={18} /></button>
                <div className="filter-content">
                  <div className="filter-heading"><span>Приоритеты</span><small>влияют на оценку</small></div>
                  <div className="priority-list">{PRIORITIES.map((priority) => <button key={priority} className={priorities.includes(priority) ? "selected" : ""} onClick={() => togglePriority(priority)} aria-pressed={priorities.includes(priority)}><span className="check-box">{priorities.includes(priority) && <Check size={14} />}</span>{priorityLabels[priority]}</button>)}</div>
                  <button className="button button-primary apply-priorities" onClick={() => void performSearch()}>Пересчитать выбор</button>
                  <div className="filter-heading filters-title"><span>Фильтры</span><small>скрывают варианты</small></div>
                  <label className="check-label"><input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} /> Только в наличии</label>
                  <label className={`check-label ${!result.request.budget ? "disabled" : ""}`}><input type="checkbox" checked={budgetOnly} disabled={!result.request.budget} onChange={(e) => setBudgetOnly(e.target.checked)} /> В пределах бюджета{result.request.budget ? `: ${money(result.request.budget)}` : " (не задан)"}</label>
                  <label className="check-label"><input type="checkbox" checked={pickupOnly} onChange={(e) => setPickupOnly(e.target.checked)} /> Есть пункт выдачи</label>
                  <label className="check-label"><input type="checkbox" checked={knownDeliveryOnly} onChange={(e) => setKnownDeliveryOnly(e.target.checked)} /> Доставка полностью известна</label>
                  <details className="test-details"><summary>Сценарий испытания</summary><label className="check-label"><input type="checkbox" checked={simulateError} onChange={(e) => setSimulateError(e.target.checked)} /> Имитировать отказ источника</label><small>Нажмите «Пересчитать выбор» после изменения.</small></details>
                </div>
              </aside>

              <div className="offers-column">
                <div className="sort-row"><span><ArrowDownUp size={16} /> Сортировка</span><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Сортировка предложений"><option value="recommended">По рекомендации</option><option value="price">Сначала дешевле</option><option value="days">Сначала быстрее</option><option value="rating">По рейтингу</option></select></div>
                {visibleOffers.length === 0 ? <div className="empty-state"><SlidersHorizontal size={32} /><h3>Под фильтры ничего не попало</h3><p>Измените бюджет или снимите часть ограничений.</p><button className="button" onClick={() => { setInStockOnly(false); setBudgetOnly(false); setPickupOnly(false); setKnownDeliveryOnly(false); }}>Сбросить фильтры</button></div> : visibleOffers.map((offer) => <OfferCard key={offer.id} offer={offer} onDetails={onOpenOffer} onSave={(item) => void save(item)} />)}
              </div>

              <aside className="recommendation-panel">
                {result.recommendation && <><div className="recommendation-label"><Sparkles size={18} /> Выбор системы</div><h3>{result.recommendation.store}</h3><strong className="recommendation-price">{money(result.recommendation.fullCost ?? result.recommendation.price)}</strong><span className="score">Оценка {result.recommendation.score}/100</span><p>{result.explanation}</p><div className="reason-list"><span><Truck size={17} />{result.recommendation.deliveryDays === null ? "Срок доставки не указан" : `Доставка за ${result.recommendation.deliveryDays} дн.`}</span><span><ShieldCheck size={17} />{result.recommendation.warrantyMonths === null ? "Гарантия не указана" : `Гарантия ${result.recommendation.warrantyMonths} мес.`}</span></div><button className="button button-primary" onClick={() => onOpenOffer(result.recommendation!)}>Проверить условия</button><small>Если вы меняете приоритеты, рекомендация пересчитывается на сервере. История предпочтений в демо не используется.</small></>}
              </aside>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
