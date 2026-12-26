import { useEffect, useState } from "react";
import { Bell, BellOff, CheckCheck, Heart, History, LoaderCircle, RefreshCw, Trash2, UserRound } from "lucide-react";
import { PRIORITIES, type Favorite, type NotificationItem, type Priority, type Profile, type User } from "@contracts/shopping";
import { apiFetch, dateTime, money } from "@/lib/api";

const labels: Record<Priority, string> = { price: "Минимальная цена", speed: "Быстрая доставка", reliability: "Надёжность продавца", warranty: "Гарантия", returns: "Условия возврата" };
type View = "favorites" | "notifications" | "profile";
type HistoryItem = { id: string; query: string; createdAt: string };
type Props = { view: View; user: User; profile: Profile; onProfile: (profile: Profile) => void; onToast: (message: string) => void; onDeleted: () => void };

export function AccountView({ view, user, profile, onProfile, onToast, onDeleted }: Props) {
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [form, setForm] = useState<Profile>(profile);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const [fav, notes, past] = await Promise.all([
        apiFetch<{ favorites: Favorite[] }>("/favorites"), apiFetch<{ notifications: NotificationItem[] }>("/notifications"), apiFetch<{ history: HistoryItem[] }>("/history"),
      ]);
      setFavorites(fav.favorites); setNotifications(notes.notifications); setHistory(past.history);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Не удалось загрузить данные"); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, [view]);

  async function toggleFavorite(favorite: Favorite) {
    try { const result = await apiFetch<{ favorites: Favorite[] }>(`/favorites/${favorite.offerId}`, { method: "PATCH", body: JSON.stringify({ notifyEnabled: !favorite.notifyEnabled }) }); setFavorites(result.favorites); }
    catch (reason) { onToast(reason instanceof Error ? reason.message : "Ошибка настройки"); }
  }
  async function remove(id: string) {
    try { const result = await apiFetch<{ favorites: Favorite[] }>(`/favorites/${id}`, { method: "DELETE" }); setFavorites(result.favorites); onToast("Товар удалён из избранного"); }
    catch (reason) { onToast(reason instanceof Error ? reason.message : "Ошибка удаления"); }
  }
  async function changePrice(id: string) {
    try { const result = await apiFetch<{ message: string }>(`/favorites/${id}/simulate-price-change`, { method: "POST" }); onToast(result.message); await load(); }
    catch (reason) { onToast(reason instanceof Error ? reason.message : "Ошибка имитации"); }
  }
  async function readAll() {
    const result = await apiFetch<{ notifications: NotificationItem[] }>("/notifications/read", { method: "POST" }); setNotifications(result.notifications);
  }
  async function saveProfile() {
    try { const result = await apiFetch<{ profile: Profile }>("/profile", { method: "PUT", body: JSON.stringify({ ...form, budget: form.budget ? Number(form.budget) : null, notifyThreshold: Number(form.notifyThreshold) }) }); onProfile(result.profile); onToast("Настройки профиля сохранены"); }
    catch (reason) { onToast(reason instanceof Error ? reason.message : "Ошибка сохранения"); }
  }
  async function clearHistory() {
    const result = await apiFetch<{ history: HistoryItem[] }>("/history", { method: "DELETE" }); setHistory(result.history); onToast("История запросов удалена");
  }
  async function deleteAccount() {
    if (!window.confirm("Удалить локальный профиль, избранное, уведомления и историю? Действие необратимо.")) return;
    await apiFetch("/profile", { method: "DELETE" }); onDeleted();
  }

  const title = view === "favorites" ? "Избранное" : view === "notifications" ? "Уведомления" : "Профиль и настройки";
  return (
    <main id="main-content" className="account-page">
      <div className="account-heading"><div><span className="section-index">ЛИЧНЫЙ КОНТУР / {user.email}</span><h1>{title}</h1></div><button className="button" onClick={() => void load()}><RefreshCw size={17} /> Обновить</button></div>
      {loading && <div className="loading-state"><LoaderCircle className="spin" /><strong>Загружаем сохранённые данные…</strong></div>}
      {error && <div className="state-banner error-banner">{error}<button onClick={() => void load()}>Повторить</button></div>}
      {!loading && !error && view === "favorites" && (
        favorites.length === 0 ? <div className="empty-state"><Heart size={34} /><h2>Здесь появятся сохранённые товары</h2><p>Нажмите на значок сердца в любом предложении. Повторное сохранение не создаёт дубликат.</p></div> :
        <div className="favorite-list">{favorites.map((favorite) => <article className="favorite-row" key={favorite.offerId}><div><span className="tag">{favorite.store}</span><h2>{favorite.productName}</h2><small>Обновлено {dateTime(favorite.updatedAt)}</small></div><div className="favorite-prices"><span>Прежняя цена <s>{money(favorite.previousPrice)}</s></span><strong>{money(favorite.currentPrice)}</strong>{favorite.currentPrice < favorite.previousPrice && <span className="price-drop">Цена снизилась на {money(favorite.previousPrice - favorite.currentPrice)}</span>}</div><div className="favorite-actions"><button className="button" onClick={() => void toggleFavorite(favorite)}>{favorite.notifyEnabled ? <Bell size={17} /> : <BellOff size={17} />}{favorite.notifyEnabled ? "Уведомления вкл." : "Уведомления выкл."}</button><button className="button" onClick={() => void changePrice(favorite.offerId)}>Имитировать снижение цены</button><button className="icon-button danger-button" onClick={() => void remove(favorite.offerId)} aria-label="Удалить из избранного"><Trash2 size={19} /></button></div></article>)}</div>
      )}
      {!loading && !error && view === "notifications" && <>
        <div className="section-actions"><span>{notifications.filter((item) => !item.read).length} непрочитанных</span><button className="button" onClick={() => void readAll()} disabled={!notifications.length}><CheckCheck size={17} /> Отметить все прочитанными</button></div>
        {notifications.length === 0 ? <div className="empty-state"><Bell size={34} /><h2>Уведомлений пока нет</h2><p>Сохраните товар и запустите имитацию снижения цены в разделе «Избранное».</p></div> : <div className="notification-list">{notifications.map((note) => <article className={note.read ? "notification read" : "notification"} key={note.id}><Bell size={20} /><div><p>{note.message}</p><small>{dateTime(note.createdAt)} · {note.read ? "Прочитано" : "Новое"}</small></div></article>)}</div>}
      </>}
      {!loading && !error && view === "profile" && <div className="profile-grid">
        <section className="profile-section"><div className="profile-section-title"><UserRound /><div><h2>Регион и рекомендации</h2><p>Только данные, необходимые для работы сервиса.</p></div></div><div className="profile-form"><label>Имя<input value={user.name} disabled /><small>Имя задаётся при регистрации</small></label><label>Регион<input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} /></label><label>Бюджет по умолчанию, ₽<input type="number" min="1" value={form.budget ?? ""} onChange={(e) => setForm({ ...form, budget: e.target.value ? Number(e.target.value) : null })} /></label><fieldset><legend>Приоритеты по умолчанию</legend>{PRIORITIES.map((priority) => <label className="check-label" key={priority}><input type="checkbox" checked={form.priorities.includes(priority)} onChange={() => setForm({ ...form, priorities: form.priorities.includes(priority) ? form.priorities.filter((item) => item !== priority) : [...form.priorities, priority] })} />{labels[priority]}</label>)}</fieldset><label>Минимальное изменение цены для уведомления, ₽<input type="number" min="0" value={form.notifyThreshold} onChange={(e) => setForm({ ...form, notifyThreshold: Number(e.target.value) })} /></label><label>Частота сообщений<select value={form.notifyFrequency} onChange={(e) => setForm({ ...form, notifyFrequency: e.target.value as Profile["notifyFrequency"] })}><option value="instant">Сразу</option><option value="daily">Раз в день</option><option value="weekly">Раз в неделю</option></select><small>В демо частота сохраняется, фоновая доставка сообщений не запускается.</small></label><button className="button button-primary" onClick={() => void saveProfile()}>Сохранить настройки</button></div></section>
        <section className="profile-section"><div className="profile-section-title"><History /><div><h2>История запросов</h2><p>Последние 20 запросов, только в вашем профиле.</p></div></div>{history.length === 0 ? <p className="muted-block">История пуста.</p> : <div className="history-list">{history.map((item) => <div key={item.id}><span>{item.query}</span><small>{dateTime(item.createdAt)}</small></div>)}</div>}<button className="button" disabled={!history.length} onClick={() => void clearHistory()}><Trash2 size={17} /> Очистить историю</button><div className="danger-zone"><h3>Удаление профиля</h3><p>Удаляет учётную запись и все связанные локальные данные.</p><button className="button danger-outline" onClick={() => void deleteAccount()}>Удалить профиль</button></div></section>
      </div>}
    </main>
  );
}
