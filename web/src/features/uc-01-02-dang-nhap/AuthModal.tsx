import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Envelope,
  Eye,
  EyeSlash,
  Lock,
  Phone,
  Racquet,
  User,
  X,
} from '@phosphor-icons/react';
import { useAuth, type AuthModalMode } from '../../auth/useAuth';
import { ApiError } from '../../lib/client';
import type { RegisterRequest } from '../../lib/types';
import { useToast } from '../../shared/toastContext';
import { authApi } from './authApi';
import {
  normalizePhone,
  validateLogin,
  validateRegister,
  type FieldErrors,
} from './validation';
import './authModal.css';

const REMEMBER_KEY = 'sporthub.remember_username';

function mapProblemErrorsToRegister(
  errors?: Record<string, string[]>,
): FieldErrors<RegisterRequest> {
  if (!errors) return {};
  const mapped: FieldErrors<RegisterRequest> = {};
  for (const [rawKey, msgs] of Object.entries(errors)) {
    const first = msgs?.[0];
    if (!first) continue;
    const key = rawKey.toLowerCase();
    if (key.includes('fullname') || key === 'name') mapped.fullName = first;
    else if (key.includes('phone')) mapped.phone = first;
    else if (key.includes('email')) mapped.email = first;
    else if (key.includes('confirm')) mapped.confirmPassword = first;
    else if (key.includes('password')) mapped.password = first;
  }
  return mapped;
}

export function AuthModal() {
  const {
    authModal,
    closeAuthModal,
    openAuthModal,
    signIn,
    sessionExpired,
    clearSessionExpired,
  } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const isOpen = authModal.open;
  const mode: AuthModalMode = authModal.mode;

  // UC-02: Đăng nhập
  const [username, setUsername] = useState<string>(() => localStorage.getItem(REMEMBER_KEY) ?? '');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [remember, setRemember] = useState<boolean>(true);
  const [loginErrors, setLoginErrors] = useState<{ username?: string; password?: string }>({});

  // UC-01: Đăng ký
  const [regForm, setRegForm] = useState<RegisterRequest>({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showRegPassword, setShowRegPassword] = useState<boolean>(false);
  const [regErrors, setRegErrors] = useState<FieldErrors<RegisterRequest>>({});

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const expiredNotice =
    mode === 'login' && (authModal.expired || sessionExpired)
      ? 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.'
      : null;

  const resetKey = `${mode}-${isOpen}`;
  const [prevResetKey, setPrevResetKey] = useState(resetKey);
  if (prevResetKey !== resetKey) {
    setPrevResetKey(resetKey);
    setApiError(null);
    setLoginErrors({});
    setRegErrors({});
  }

  // Khóa cuộn, giữ focus trong hộp thoại, đóng bằng Esc và trả focus (file 05 mục 6)
  useEffect(() => {
    if (!isOpen) return;
    openerRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      const firstInput = dialogRef.current?.querySelector<HTMLElement>('input');
      firstInput?.focus();
    }, 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeAuthModal();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      openerRef.current?.focus();
    };
  }, [isOpen, closeAuthModal]);

  if (!isOpen) return null;

  const switchMode = (nextMode: AuthModalMode) => {
    openAuthModal(nextMode, { redirectTo: authModal.redirectTo, expired: false });
  };

  const focusFirstInvalid = (form: HTMLFormElement) => {
    window.setTimeout(() => {
      form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }, 0);
  };

  const handleLoginSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setApiError(null);
    clearSessionExpired();
    const errs = validateLogin(username, password);
    setLoginErrors(errs);
    if (Object.keys(errs).length > 0) {
      focusFirstInvalid(form);
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.login({ username: username.trim(), password });
      if (remember) localStorage.setItem(REMEMBER_KEY, username.trim());
      else localStorage.removeItem(REMEMBER_KEY);
      signIn(res);
      setPassword('');
      closeAuthModal();
      toast.show(`Chào mừng ${res.user.fullName} quay trở lại!`, 'success');

      const safeRedirect =
        authModal.redirectTo && authModal.redirectTo.startsWith('/') ? authModal.redirectTo : null;
      if (safeRedirect) {
        navigate(safeRedirect, { replace: true });
      } else if (res.user.role === 'OWNER') {
        navigate('/owner/courts', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError(`${err.message} (${err.code})`);
      } else {
        setApiError('Đăng nhập thất bại. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setApiError(null);
    clearSessionExpired();
    const errs = validateRegister(regForm);
    setRegErrors(errs);
    if (Object.keys(errs).length > 0) {
      focusFirstInvalid(form);
      return;
    }

    setSubmitting(true);
    try {
      const payload: RegisterRequest = {
        ...regForm,
        fullName: regForm.fullName.trim(),
        phone: normalizePhone(regForm.phone),
        email: regForm.email.trim(),
      };
      await authApi.register(payload);
      setUsername(payload.phone);
      setPassword('');
      setRegForm({ fullName: '', phone: '', email: '', password: '', confirmPassword: '' });
      setRegErrors({});
      toast.show('Đăng ký thành công! Vui lòng đăng nhập để tiếp tục.', 'success');
      switchMode('login');
    } catch (err) {
      if (err instanceof ApiError) {
        const msg = `${err.message} (${err.code})`;
        setApiError(msg);
        if (err.code === 'E-SportHub-018') {
          const fieldErrs = mapProblemErrorsToRegister(err.errors);
          if (Object.keys(fieldErrs).length > 0) {
            setRegErrors(fieldErrs);
            focusFirstInvalid(form);
          }
        }
      } else {
        setApiError('Đăng ký tài khoản thất bại. Vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const updateReg = (key: keyof RegisterRequest, val: string) => {
    setRegForm((prev) => ({ ...prev, [key]: val }));
    if (regErrors[key]) setRegErrors((prev) => ({ ...prev, [key]: undefined }));
    if (apiError) setApiError(null);
  };

  return (
    <div
      className="sh-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sh-auth-modal-title"
      onClick={closeAuthModal}
    >
      <div
        ref={dialogRef}
        className="sh-modal-stage"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sh-dot-matrix sh-dot-card-top" aria-hidden="true" />
        <div className="sh-dot-matrix sh-dot-card-bottom" aria-hidden="true" />
        <div className="sh-card-neon-frame" aria-hidden="true" />

        <div className={`sh-glass-card ${mode === 'register' ? 'is-register' : ''}`}>
          <button
            type="button"
            className="sh-modal-close"
            aria-label="Đóng khung đăng nhập"
            onClick={closeAuthModal}
          >
            <X size={16} weight="bold" aria-hidden="true" />
          </button>

          {mode === 'login' ? (
            <>
              <div className="sh-brand-row">
                <div className="sh-brand-logo" aria-hidden="true">
                  <Racquet size={22} weight="regular" />
                </div>
                <div className="sh-brand-meta">
                  <span className="sh-brand-name">SportHub</span>
                  <span className="sh-brand-tagline">Hẹn nhau ra sân, để đam mê bùng cháy</span>
                </div>
              </div>

              <div className="sh-welcome">
                <h2 id="sh-auth-modal-title">Chào mừng trở lại!</h2>
                <p>Đăng nhập tài khoản để đặt sân</p>
              </div>

              {(apiError ?? expiredNotice) && (
                <div className="sh-alert-error" role="alert">
                  {apiError ?? expiredNotice}
                </div>
              )}

              <form className="sh-form" onSubmit={handleLoginSubmit} noValidate>
                <div className="sh-field">
                  <label htmlFor="sh-login-user">Email hoặc số điện thoại</label>
                  <div className={`sh-input-shell ${loginErrors.username ? 'has-error' : ''}`}>
                    <span className="sh-input-icon">
                      <User size={17} weight="regular" aria-hidden="true" />
                    </span>
                    <input
                      id="sh-login-user"
                      type="text"
                      autoComplete="username"
                      placeholder="Nhập số điện thoại hoặc email của bạn"
                      value={username}
                      aria-invalid={loginErrors.username ? 'true' : undefined}
                      aria-describedby={loginErrors.username ? 'sh-login-user-err' : undefined}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (loginErrors.username) setLoginErrors((p) => ({ ...p, username: undefined }));
                        if (apiError) setApiError(null);
                      }}
                    />
                  </div>
                  {loginErrors.username && (
                    <small id="sh-login-user-err" className="sh-field-err">
                      {loginErrors.username}
                    </small>
                  )}
                </div>

                <div className="sh-field">
                  <label htmlFor="sh-login-pass">Mật khẩu</label>
                  <div className={`sh-input-shell ${loginErrors.password ? 'has-error' : ''}`}>
                    <span className="sh-input-icon">
                      <Lock size={17} weight="regular" aria-hidden="true" />
                    </span>
                    <input
                      id="sh-login-pass"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Nhập mật khẩu"
                      value={password}
                      aria-invalid={loginErrors.password ? 'true' : undefined}
                      aria-describedby={loginErrors.password ? 'sh-login-pass-err' : undefined}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (loginErrors.password) setLoginErrors((p) => ({ ...p, password: undefined }));
                        if (apiError) setApiError(null);
                      }}
                    />
                    <button
                      type="button"
                      className="sh-eye-btn"
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      onClick={() => setShowPassword((p) => !p)}
                    >
                      {showPassword ? (
                        <EyeSlash size={18} weight="regular" aria-hidden="true" />
                      ) : (
                        <Eye size={18} weight="regular" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {loginErrors.password && (
                    <small id="sh-login-pass-err" className="sh-field-err">
                      {loginErrors.password}
                    </small>
                  )}
                </div>

                <label className="sh-remember">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                  <span className="sh-checkbox" aria-hidden="true">
                    <svg viewBox="0 0 14 14" width="11" height="11" fill="none">
                      <path
                        d="M2.5 7.3 5.6 10.4 11.5 3.8"
                        stroke="#042615"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span className="sh-remember-label">Ghi nhớ đăng nhập</span>
                </label>

                <button
                  type="submit"
                  className="sh-submit-btn"
                  disabled={submitting}
                  aria-busy={submitting || undefined}
                >
                  <span className="sh-submit-label">
                    <span>{submitting ? 'ĐANG XỬ LÝ...' : 'ĐĂNG NHẬP'}</span>
                    {!submitting && <span aria-hidden="true">→</span>}
                  </span>
                  <svg className="sh-submit-flare" viewBox="0 0 96 48" fill="none" aria-hidden="true">
                    <polygon points="10,0 48,0 70,24 48,48 10,48 34,24" fill="rgba(255,255,255,0.22)" />
                    <polygon points="44,4 66,4 86,24 66,44 44,44 64,24" fill="rgba(255,255,255,0.44)" />
                  </svg>
                </button>
              </form>

              <p className="sh-switch-prompt">
                Bạn chưa có tài khoản?{' '}
                <button type="button" className="sh-switch-link" onClick={() => switchMode('register')}>
                  Đăng ký ngay
                </button>
              </p>
            </>
          ) : (
            <>
              <div className="sh-welcome is-compact">
                <div className="sh-reg-heading-row">
                  <button
                    type="button"
                    className="sh-reg-back"
                    aria-label="Quay lại đăng nhập"
                    title="Quay lại đăng nhập"
                    onClick={() => switchMode('login')}
                  >
                    <ArrowLeft size={20} weight="regular" aria-hidden="true" />
                  </button>
                  <h2 id="sh-auth-modal-title">Đăng ký tài khoản</h2>
                </div>
                <p>Tạo tài khoản hội viên để đặt sân &amp; nhận ưu đãi</p>
              </div>

              {(apiError ?? expiredNotice) && (
                <div className="sh-alert-error" role="alert">
                  {apiError ?? expiredNotice}
                </div>
              )}

              <form className="sh-form is-register" onSubmit={handleRegisterSubmit} autoComplete="off" noValidate>
                <div className="sh-field">
                  <label htmlFor="sh-reg-name">Họ và tên</label>
                  <div className={`sh-input-shell ${regErrors.fullName ? 'has-error' : ''}`}>
                    <span className="sh-input-icon">
                      <User size={17} weight="regular" aria-hidden="true" />
                    </span>
                    <input
                      id="sh-reg-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Nhập họ và tên của bạn"
                      value={regForm.fullName}
                      aria-invalid={regErrors.fullName ? 'true' : undefined}
                      aria-describedby={regErrors.fullName ? 'sh-reg-name-err' : undefined}
                      onChange={(e) => updateReg('fullName', e.target.value)}
                    />
                  </div>
                  {regErrors.fullName && (
                    <small id="sh-reg-name-err" className="sh-field-err">
                      {regErrors.fullName}
                    </small>
                  )}
                </div>

                <div className="sh-field">
                  <label htmlFor="sh-reg-phone">Số điện thoại</label>
                  <div className={`sh-input-shell ${regErrors.phone ? 'has-error' : ''}`}>
                    <span className="sh-input-icon">
                      <Phone size={17} weight="regular" aria-hidden="true" />
                    </span>
                    <input
                      id="sh-reg-phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="0912345678"
                      value={regForm.phone}
                      aria-invalid={regErrors.phone ? 'true' : undefined}
                      aria-describedby={regErrors.phone ? 'sh-reg-phone-err' : undefined}
                      onChange={(e) => updateReg('phone', e.target.value)}
                    />
                  </div>
                  {regErrors.phone && (
                    <small id="sh-reg-phone-err" className="sh-field-err">
                      {regErrors.phone}
                    </small>
                  )}
                </div>

                <div className="sh-field">
                  <label htmlFor="sh-reg-email">Email</label>
                  <div className={`sh-input-shell ${regErrors.email ? 'has-error' : ''}`}>
                    <span className="sh-input-icon">
                      <Envelope size={17} weight="regular" aria-hidden="true" />
                    </span>
                    <input
                      id="sh-reg-email"
                      type="email"
                      autoComplete="email"
                      placeholder="ban@email.vn"
                      value={regForm.email}
                      aria-invalid={regErrors.email ? 'true' : undefined}
                      aria-describedby={regErrors.email ? 'sh-reg-email-err' : undefined}
                      onChange={(e) => updateReg('email', e.target.value)}
                    />
                  </div>
                  {regErrors.email && (
                    <small id="sh-reg-email-err" className="sh-field-err">
                      {regErrors.email}
                    </small>
                  )}
                </div>

                <div className="sh-field">
                  <label htmlFor="sh-reg-pass">Mật khẩu</label>
                  <div className={`sh-input-shell ${regErrors.password ? 'has-error' : ''}`}>
                    <span className="sh-input-icon">
                      <Lock size={17} weight="regular" aria-hidden="true" />
                    </span>
                    <input
                      id="sh-reg-pass"
                      type={showRegPassword ? 'text' : 'password'}
                      autoComplete="one-time-code"
                      data-lpignore="true"
                      data-1p-ignore="true"
                      placeholder="Từ 8 ký tự, có chữ và số"
                      value={regForm.password}
                      aria-invalid={regErrors.password ? 'true' : undefined}
                      aria-describedby={regErrors.password ? 'sh-reg-pass-err' : 'sh-reg-pass-hint'}
                      onChange={(e) => updateReg('password', e.target.value)}
                    />
                    <button
                      type="button"
                      className="sh-eye-btn"
                      aria-label={showRegPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      onClick={() => setShowRegPassword((p) => !p)}
                    >
                      {showRegPassword ? (
                        <EyeSlash size={18} weight="regular" aria-hidden="true" />
                      ) : (
                        <Eye size={18} weight="regular" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {regErrors.password ? (
                    <small id="sh-reg-pass-err" className="sh-field-err">
                      {regErrors.password}
                    </small>
                  ) : (
                    <small id="sh-reg-pass-hint" className="sh-field-hint">
                      Từ 8 ký tự, có chữ và số
                    </small>
                  )}
                </div>

                <div className="sh-field">
                  <label htmlFor="sh-reg-confirm">Xác nhận mật khẩu</label>
                  <div className={`sh-input-shell ${regErrors.confirmPassword ? 'has-error' : ''}`}>
                    <span className="sh-input-icon">
                      <Lock size={17} weight="regular" aria-hidden="true" />
                    </span>
                    <input
                      id="sh-reg-confirm"
                      type={showRegPassword ? 'text' : 'password'}
                      autoComplete="one-time-code"
                      data-lpignore="true"
                      data-1p-ignore="true"
                      placeholder="Nhập lại mật khẩu"
                      value={regForm.confirmPassword}
                      aria-invalid={regErrors.confirmPassword ? 'true' : undefined}
                      aria-describedby={regErrors.confirmPassword ? 'sh-reg-confirm-err' : undefined}
                      onChange={(e) => updateReg('confirmPassword', e.target.value)}
                    />
                  </div>
                  {regErrors.confirmPassword && (
                    <small id="sh-reg-confirm-err" className="sh-field-err">
                      {regErrors.confirmPassword}
                    </small>
                  )}
                </div>

                <button
                  type="submit"
                  className="sh-submit-btn"
                  disabled={submitting}
                  aria-busy={submitting || undefined}
                >
                  <span className="sh-submit-label">
                    <span>{submitting ? 'ĐANG ĐĂNG KÝ...' : 'ĐĂNG KÝ TÀI KHOẢN'}</span>
                    {!submitting && <span aria-hidden="true">→</span>}
                  </span>
                  <svg className="sh-submit-flare" viewBox="0 0 96 48" fill="none" aria-hidden="true">
                    <polygon points="10,0 48,0 70,24 48,48 10,48 34,24" fill="rgba(255,255,255,0.22)" />
                    <polygon points="44,4 66,4 86,24 66,44 44,44 64,24" fill="rgba(255,255,255,0.44)" />
                  </svg>
                </button>
              </form>

              <p className="sh-switch-prompt">
                Đã có tài khoản?{' '}
                <button type="button" className="sh-switch-link" onClick={() => switchMode('login')}>
                  Đăng nhập ngay
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
