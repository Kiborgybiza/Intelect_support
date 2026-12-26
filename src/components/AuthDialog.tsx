import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { Profile, User } from "@contracts/shopping";
import { apiFetch } from "@/lib/api";

type Mode = "login" | "register" | "recovery";
type Props = { onClose: () => void; onSuccess: (user: User, profile: Profile) => void };

export function AuthDialog({ onClose, onSuccess }: Props) {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(""); setMessage("");
    if (mode === "recovery") {
      setMessage("В демонстрационном контуре письма не отправляются. Для проверки создайте новый локальный профиль.");
      return;
    }
    setBusy(true);
    try {
      const result = await apiFetch<{ user: User; profile: Profile }>(`/auth/${mode === "login" ? "login" : "register"}`, {
        method: "POST", body: JSON.stringify({ email, password, ...(mode === "register" ? { name } : {}) }),
      });
      onSuccess(result.user, result.profile);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось выполнить вход");
    } finally { setBusy(false); }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="icon-button modal-close" onClick={onClose} aria-label="Закрыть"><X /></button>
        <span className="tag tag-accent">Личный контур</span>
        <h2 id="auth-title">{mode === "register" ? "Создать профиль" : mode === "recovery" ? "Восстановление доступа" : "С возвращением"}</h2>
        <p>{mode === "register" ? "Сохраняйте предпочтения, избранное и историю запросов. Платёжные данные не нужны." : "Войдите, чтобы сохранять товары и получать уведомления об изменении цены."}</p>
        <form onSubmit={submit} className="stack-form">
          {mode === "register" && <label>Имя<input autoFocus value={name} onChange={(e) => setName(e.target.value)} minLength={2} required autoComplete="name" /></label>}
          <label>Email<input autoFocus={mode !== "register"} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="name@example.ru" /></label>
          {mode !== "recovery" && <label>Пароль<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required autoComplete={mode === "login" ? "current-password" : "new-password"} /><small>Не менее 8 символов</small></label>}
          {error && <div className="form-error" role="alert">{error}</div>}
          {message && <div className="form-success" role="status">{message}</div>}
          <button className="button button-primary" disabled={busy}>{busy ? "Проверяем…" : mode === "register" ? "Создать профиль" : mode === "recovery" ? "Проверить возможность" : "Войти"}</button>
        </form>
        <div className="auth-links">
          {mode !== "recovery" && <button className="text-button" onClick={() => { setMode("recovery"); setError(""); }}>Забыли пароль?</button>}
          <button className="text-button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); setMessage(""); }}>
            {mode === "login" ? "Создать профиль" : "Вернуться ко входу"}
          </button>
        </div>
      </section>
    </div>
  );
}
