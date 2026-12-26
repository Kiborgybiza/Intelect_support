import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Bell, Check, Heart, LogOut, Search, ShieldCheck, ShoppingBag, Truck, UserRound, X } from "lucide-react";
import type { Profile, RankedOffer, User } from "@contracts/shopping";
import { apiFetch, dateTime, money } from "@/lib/api";
import { AuthDialog } from "@/components/AuthDialog";
import { SearchView } from "@/views/SearchView";
import { AccountView } from "@/views/AccountView";
import "./App.css";

type View = "search" | "favorites" | "notifications" | "profile";

export default function App() {
  const [view, setView] = useState<View>("search");
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingView, setPendingView] = useState<View | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<RankedOffer | null>(null);
  const [externalOffer, setExternalOffer] = useState<RankedOffer | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    apiFetch<{ user: User | null; profile: Profile | null }>("/auth/me").then((result) => { setUser(result.user); setProfile(result.profile); }).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") { setSelectedOffer(null); setExternalOffer(null); } };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, []);

  const showToast = useCallback((message: string) => setToast(message), []);
  function navigate(next: View) {
    if (next !== "search" && !user) { setPendingView(next); setAuthOpen(true); return; }
    setView(next); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function authSuccess(nextUser: User, nextProfile: Profile) {
    setUser(nextUser); setProfile(nextProfile); setAuthOpen(false);
    if (pendingView) setView(pendingView);
    setPendingView(null); showToast("Профиль подключён. Данные сохраняются локально.");
  }
  async function logout() {
    await apiFetch("/auth/logout", { method: "POST" }); setUser(null); setProfile(null); setView("search"); showToast("Вы вышли из профиля");
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Перейти к содержимому</a>
      <header className="site-header">
        <button className="brand" onClick={() => navigate("search")} aria-label="Умный Шопинг — на главную"><ShoppingBag size={25} /><span>УМНЫЙ<br />ШОПИНГ</span></button>
        <nav aria-label="Основная навигация">
          <button className={view === "search" ? "active" : ""} onClick={() => navigate("search")}><Search size={18} />Поиск</button>
          <button className={view === "favorites" ? "active" : ""} onClick={() => navigate("favorites")}><Heart size={18} />Избранное</button>
          <button className={view === "notifications" ? "active" : ""} onClick={() => navigate("notifications")}><Bell size={18} />Уведомления</button>
        </nav>
        <div className="header-account">
          {user ? <><button className={view === "profile" ? "active" : ""} onClick={() => navigate("profile")}><UserRound size={18} /><span>{user.name}</span></button><button className="icon-button" onClick={() => void logout()} aria-label="Выйти" title="Выйти"><LogOut size={19} /></button></> : <button className="button button-primary" onClick={() => { setPendingView(null); setAuthOpen(true); }}><UserRound size={18} />Войти</button>}
        </div>
      </header>
      <div className="demo-strip"><span><strong>ДЕМОНСТРАЦИОННЫЙ КОНТУР</strong> · предложения и магазины являются тестовыми</span><span>FR-01—FR-09 · локальное хранение</span></div>

      {view === "search" ? <SearchView user={user} onRequireAuth={() => { setPendingView(null); setAuthOpen(true); }} onToast={showToast} onOpenOffer={setSelectedOffer} /> : user && profile ? <AccountView view={view} user={user} profile={profile} onProfile={setProfile} onToast={showToast} onDeleted={() => { setUser(null); setProfile(null); setView("search"); }} /> : null}

      <footer className="site-footer"><div className="brand footer-brand"><ShoppingBag size={24} /><span>УМНЫЙ ШОПИНГ</span></div><p>Проверяемый прототип по ТЗ команды DAO. Не является работающим агрегатором реальных магазинов.</p><button className="text-button" onClick={() => navigate("search")}>Новый поиск ↑</button></footer>

      {authOpen && <AuthDialog onClose={() => { setAuthOpen(false); setPendingView(null); }} onSuccess={authSuccess} />}
      {selectedOffer && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedOffer(null); }}><section className="modal offer-modal" role="dialog" aria-modal="true" aria-labelledby="offer-title"><button className="icon-button modal-close" onClick={() => setSelectedOffer(null)} aria-label="Закрыть"><X /></button><span className="tag tag-accent">{selectedOffer.store} · демо</span><h2 id="offer-title">{selectedOffer.productName}</h2><div className="detail-price"><div><span>Товар</span><strong>{money(selectedOffer.price)}</strong></div><div><span>Доставка</span><strong>{selectedOffer.deliveryCost === null ? "не указано" : money(selectedOffer.deliveryCost)}</strong></div><div><span>Полная стоимость</span><strong>{money(selectedOffer.fullCost)}</strong></div></div><div className="detail-grid"><div><Truck /><span>Доставка</span><strong>{selectedOffer.deliveryDays === null ? "Срок не указан" : `${selectedOffer.deliveryDays} дн.`}</strong><p>{selectedOffer.pickupAvailable ? "Доступен пункт выдачи" : selectedOffer.pickupAvailable === false ? "Пункт выдачи недоступен" : "ПВЗ: не указано"}</p></div><div><ShieldCheck /><span>Гарантия и возврат</span><strong>{selectedOffer.warrantyMonths === null ? "Гарантия не указана" : `${selectedOffer.warrantyMonths} мес.`}</strong><p>{selectedOffer.returnDays === null ? "Возврат не указан" : `Возврат: ${selectedOffer.returnDays} дн.`}</p></div><div><Check /><span>Оплата</span><strong>{selectedOffer.payment.join(" · ")}</strong><p>Оплата выполняется у продавца</p></div></div><div className="source-note">Источник: {selectedOffer.store}<br />Получено: {dateTime(selectedOffer.fetchedAt)}<br />Отсутствующие сведения не заменяются предположениями.</div><button className="button button-primary" onClick={() => setExternalOffer(selectedOffer)}>Перейти к продавцу <ArrowUpRight size={18} /></button></section></div>}
      {externalOffer && <div className="modal-backdrop"><section className="modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="external-title"><h2 id="external-title">Переход на сторонний ресурс</h2><p>Вы переходите на демонстрационную страницу «{externalOffer.store}». Перед покупкой проверьте финальные цену, наличие, доставку, возврат и гарантию на сайте продавца.</p><div className="confirm-actions"><button className="button" onClick={() => setExternalOffer(null)}>Остаться</button><button className="button button-primary" onClick={() => { window.open(externalOffer.sourceUrl, "_blank", "noopener,noreferrer"); setExternalOffer(null); }}>Перейти <ArrowUpRight size={17} /></button></div></section></div>}
      {toast && <div className="toast" role="status"><Check size={18} />{toast}<button onClick={() => setToast("")} aria-label="Закрыть уведомление"><X size={16} /></button></div>}
    </div>
  );
}
