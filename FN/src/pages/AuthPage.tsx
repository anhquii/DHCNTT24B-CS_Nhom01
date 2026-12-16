import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle,
  Envelope,
  Eye,
  EyeSlash,
  Lock,
  LockSimple,
  PaperPlaneTilt,
  Phone,
  Racquet,
  User,
} from '@phosphor-icons/react';
import { ApiError } from '../api/client';
import { authApi } from '../api/services';
import type { RegisterRequest } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Modal, useToast } from '../components/Feedback';
import { Button } from '../components/ui';
import {
  normalizePhone,
  validateLogin,
  validateRegister,
  type FieldErrors,
} from '../utils/validation';
import './authArena.css';

function IconShuttle({ width, height }: { width?: number; height?: number }) {
  return <Racquet size={width ?? height ?? 22} weight="regular" aria-hidden="true" />;
}

function IconCheckCircle({ width, height }: { width?: number; height?: number }) {
  return <CheckCircle size={width ?? height ?? 20} weight="regular" aria-hidden="true" />;
}

function IconUserField() {
  return <User size={17} weight="regular" aria-hidden="true" />;
}

function IconLockField() {
  return <Lock size={17} weight="regular" aria-hidden="true" />;
}

function IconPhoneField() {
  return <Phone size={17} weight="regular" aria-hidden="true" />;
}

function IconMailField() {
  return <Envelope size={17} weight="regular" aria-hidden="true" />;
}

function IconEye() {
  return <Eye size={18} weight="regular" aria-hidden="true" />;
}

function IconEyeOff() {
  return <EyeSlash size={18} weight="regular" aria-hidden="true" />;
}

const HERO_FEATURES = [
  {
    title: 'Đặt lịch giữ sân tức thì',
    subtitle: 'Xác nhận ngay trong 30 giây',
  },
  {
    title: 'Quản lý đơn hàng & tích điểm',
    subtitle: 'Đổi quà, ưu đãi hấp dẫn',
  },
  {
    title: 'Ưu đãi thành viên Thẻ Pro',
    subtitle: 'Giảm giá giờ vàng, đặt sân trước',
  },
];

const REMEMBER_KEY = 'sporthub.remember_username';

interface AuthPageProps {
  mode: 'login' | 'register';
}

export function AuthPage({ mode }: AuthPageProps) {
  const { signIn } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectParam = searchParams.get('redirect');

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
  const [forgotOpen, setForgotOpen] = useState<boolean>(false);
  const [forgotInput, setForgotInput] = useState<string>('');
  const [forgotError, setForgotError] = useState<string | undefined>(undefined);

  const safeRedirectAfterAuth = (role: 'CUSTOMER' | 'OWNER') => {
    if (redirectParam && redirectParam.startsWith('/')) {
      navigate(redirectParam, { replace: true });
      return;
    }
    if (role === 'OWNER') {
      navigate('/owner/dispatch', { replace: true });
    } else {
      navigate('/courts', { replace: true });
    }
  };

  const focusFirstInvalid = (form: HTMLFormElement) => {
    window.setTimeout(() => {
      form.querySelector<HTMLElement>('[aria-invalid="true"], .has-error input')?.focus();
    }, 0);
  };

  const handleLoginSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setApiError(null);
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
      toast.show(`Chào mừng ${res.user.fullName} quay trở lại!`, 'success');
      safeRedirectAfterAuth(res.user.role);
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
      const res = await authApi.register(payload);
      signIn(res);
      toast.show(`Đăng ký thành công! Xin chào ${res.user.fullName}.`, 'success');
      safeRedirectAfterAuth(res.user.role);
    } catch (err) {
      if (err instanceof ApiError) {
        const msg = `${err.message} (${err.code})`;
        setApiError(msg);
        if (err.code === 'E-SportHub-012') {
          setRegErrors((prev) => ({ ...prev, phone: msg }));
        } else if (err.code === 'E-SportHub-014') {
          setRegErrors((prev) => ({ ...prev, email: msg }));
        }
      } else {
        setApiError('Đăng ký tài khoản thất bại.');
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

  const fillDemo = (demoUser: string, demoPass: string) => {
    setUsername(demoUser);
    setPassword(demoPass);
    setLoginErrors({});
    setApiError(null);
  };

  const redirectQuery = redirectParam ? `?redirect=${encodeURIComponent(redirectParam)}` : '';

  return (
    <div className="sh-auth-viewport">
      <Link to="/" className="sh-auth-home-back">
        <span aria-hidden="true">←</span>
        <span>Về trang chủ</span>
      </Link>

      {/* Ảnh nền sân cầu lông toàn khung */}
      <div className="sh-arena-backdrop" aria-hidden="true">
        <img src="/images/dangnhap.png" alt="" className="sh-arena-photo" />
        <div className="sh-arena-vignette" />
        <div className="sh-shuttle-trail" />
      </div>

      {/* Đường cắt chéo xanh Neon & mảng tối bên phải */}
      <svg className="sh-diagonal-svg" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="shRightBg" x1="0.1" y1="0" x2="0.95" y2="1">
            <stop offset="0%" stopColor="#121a1e" />
            <stop offset="48%" stopColor="#0f2020" />
            <stop offset="82%" stopColor="#0b2f22" />
            <stop offset="100%" stopColor="#0d3d2b" />
          </linearGradient>
          <radialGradient id="shEmeraldGlow" cx="78%" cy="48%" r="36%">
            <stop offset="0%" stopColor="#12d674" stopOpacity="0.24" />
            <stop offset="55%" stopColor="#0b874b" stopOpacity="0.09" />
            <stop offset="100%" stopColor="#081a15" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="shSlashMain" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#18f27e" />
            <stop offset="55%" stopColor="#05df6f" />
            <stop offset="100%" stopColor="#00d265" />
          </linearGradient>
          <linearGradient id="shSlashSub" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#26f587" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#05c460" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        <polygon points="1086,0 1600,0 1600,900 806,900" fill="url(#shRightBg)" />
        <polygon points="1086,0 1600,0 1600,900 806,900" fill="url(#shEmeraldGlow)" />

        <g stroke="rgba(255, 255, 255, 0.055)" strokeWidth="2" fill="none">
          <polygon points="948,782 992,782 976,834 932,834" />
          <polygon points="1012,782 1056,782 1040,834 996,834" />
          <polygon points="1076,782 1120,782 1104,834 1060,834" />
          <polygon points="1140,782 1184,782 1168,834 1124,834" />
          <polygon points="1204,782 1248,782 1232,834 1188,834" />
          <polygon points="1268,782 1286,782 1270,834 1252,834" />
          <polygon points="1302,782 1320,782 1304,834 1286,834" />
        </g>

        <polygon points="1074,0 1091,0 826,900 786,900" fill="url(#shSlashMain)" />
        <polygon points="806,900 842,785 828,900" fill="#10181b" />
        <polygon points="1098,16 1109,16 1020,308 1013,308" fill="url(#shSlashSub)" />
        <polygon points="906,670 912,670 844,900 834,900" fill="url(#shSlashSub)" />
      </svg>

      <svg className="sh-corner-sparkle" viewBox="0 0 32 32" width="24" height="24" fill="none" aria-hidden="true">
        <path d="M16 2 C17.4 11.2 20.8 14.6 30 16 C20.8 17.4 17.4 20.8 16 30 C14.6 20.8 11.2 17.4 2 16 C11.2 14.6 14.6 11.2 16 2Z" fill="rgba(216, 232, 225, 0.52)" />
      </svg>

      <main className="sh-auth-layout">
        {/* Cột trái */}
        <section className="sh-hero-col" aria-label="Giới thiệu SportHub">
          <div className="sh-hero-top">
            <div className="sh-hero-badge">
              <IconShuttle width={15} height={15} />
              <span>SPORTHUB • HỆ THỐNG ĐẶT SÂN CẦU LÔNG</span>
            </div>

            <h1 className="sh-hero-heading">
              <span className="sh-hero-white">HẸN NHAU</span>
              <span className="sh-hero-white">RA SÂN,</span>
              <span className="sh-hero-green">ĐỂ ĐAM MÊ BÙNG CHÁY</span>
            </h1>

            <div className="sh-features-wrap">
              <div className="sh-dot-matrix sh-dot-hero" aria-hidden="true" />
              <ul className="sh-features-list">
                {HERO_FEATURES.map((f) => (
                  <li key={f.title} className="sh-feature-card">
                    <IconCheckCircle width={22} height={22} />
                    <div className="sh-feature-copy">
                      <strong>{f.title}</strong>
                      <span>{f.subtitle}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="sh-location-pill">
            6 Sân tiêu chuẩn Yonex • Cao Lãnh, Đồng Tháp
          </div>
        </section>

        {/* Cột phải: Đăng nhập (UC-02) hoặc Đăng ký (UC-01) */}
        <section className="sh-form-col">
          <div className="sh-card-stage">
            <div className="sh-dot-matrix sh-dot-card-top" aria-hidden="true" />
            <div className="sh-dot-matrix sh-dot-card-bottom" aria-hidden="true" />
            <div className="sh-card-neon-frame" aria-hidden="true" />

            <div className={`sh-glass-card ${mode === 'register' ? 'is-register' : ''}`}>
              {mode === 'login' ? (
                <>
                  <div className="sh-brand-row">
                    <div className="sh-brand-logo" aria-hidden="true">
                      <IconShuttle width={22} height={22} />
                    </div>
                    <div className="sh-brand-meta">
                      <span className="sh-brand-name">SportHub</span>
                      <span className="sh-brand-tagline">Hẹn nhau ra sân, để đam mê bùng cháy</span>
                    </div>
                  </div>

                  <div className="sh-welcome">
                    <h2>Chào mừng trở lại!</h2>
                    <p>Đăng nhập tài khoản để đặt sân</p>
                  </div>

                  {apiError && (
                    <div className="sh-alert-error" role="alert">
                      {apiError}
                    </div>
                  )}

                  <form className="sh-form" onSubmit={handleLoginSubmit} noValidate>
                    <div className="sh-field">
                      <label htmlFor="sh-login-user">Số điện thoại / Email</label>
                      <div className={`sh-input-shell ${loginErrors.username ? 'has-error' : ''}`}>
                        <span className="sh-input-icon"><IconUserField /></span>
                        <input
                          id="sh-login-user"
                          type="text"
                          autoComplete="username"
                          placeholder="Nhập số điện thoại hoặc email của bạn"
                          value={username}
                          onChange={(e) => {
                            setUsername(e.target.value);
                            if (loginErrors.username) setLoginErrors((p) => ({ ...p, username: undefined }));
                            if (apiError) setApiError(null);
                          }}
                        />
                      </div>
                      {loginErrors.username && <small className="sh-field-err">{loginErrors.username}</small>}
                    </div>

                    <div className="sh-field">
                      <div className="sh-label-row">
                        <label htmlFor="sh-login-pass">Mật khẩu</label>
                        <button
                          type="button"
                          className="sh-forgot-btn"
                          onClick={() => {
                            setForgotInput(username.includes('@') ? username.trim() : '');
                            setForgotError(undefined);
                            setForgotOpen(true);
                          }}
                        >
                          Quên mật khẩu?
                        </button>
                      </div>
                      <div className={`sh-input-shell ${loginErrors.password ? 'has-error' : ''}`}>
                        <span className="sh-input-icon"><IconLockField /></span>
                        <input
                          id="sh-login-pass"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="Nhập mật khẩu"
                          value={password}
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
                          {showPassword ? <IconEyeOff /> : <IconEye />}
                        </button>
                      </div>
                      {loginErrors.password && <small className="sh-field-err">{loginErrors.password}</small>}
                    </div>

                    <label className="sh-remember">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                      />
                      <span className="sh-checkbox" aria-hidden="true">
                        <svg viewBox="0 0 14 14" width="11" height="11" fill="none">
                          <path d="M2.5 7.3 5.6 10.4 11.5 3.8" stroke="#042615" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                      <span className="sh-remember-label">Ghi nhớ đăng nhập</span>
                    </label>

                    <button type="submit" className="sh-submit-btn" disabled={submitting}>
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
                    <Link to={`/register${redirectQuery}`} className="sh-switch-link">
                      Đăng ký ngay
                    </Link>
                  </p>

                  <div className="sh-demo-pills" aria-label="Tài khoản kiểm thử nhanh">
                    <button type="button" className="sh-demo-pill" onClick={() => fillDemo('0900000001', 'Khach@123')}>
                      Khách Thường
                    </button>
                    <button type="button" className="sh-demo-pill" onClick={() => fillDemo('0900000002', 'Khach@123')}>
                      Khách Pro
                    </button>
                    <button type="button" className="sh-demo-pill" onClick={() => fillDemo('0900000099', 'Owner@123')}>
                      Chủ sân (Owner)
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="sh-welcome is-compact">
                    <div className="sh-reg-heading-row">
                      <Link
                        to={`/login${redirectQuery}`}
                        className="sh-reg-back"
                        aria-label="Quay lại đăng nhập"
                        title="Quay lại đăng nhập"
                      >
                        <svg viewBox="0 0 28 18" width="24" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M25.5 9H2.5" />
                          <path d="M8.5 3.5 2.5 9l6 5.5" />
                        </svg>
                      </Link>
                      <h2>Đăng ký tài khoản</h2>
                    </div>
                    <p>Tạo tài khoản hội viên để đặt sân &amp; nhận ưu đãi</p>
                  </div>

                  {apiError && (
                    <div className="sh-alert-error" role="alert">
                      {apiError}
                    </div>
                  )}

                  <form className="sh-form is-register" onSubmit={handleRegisterSubmit} noValidate>
                    <div className="sh-field">
                      <label htmlFor="sh-reg-name">Họ và tên</label>
                      <div className={`sh-input-shell ${regErrors.fullName ? 'has-error' : ''}`}>
                        <span className="sh-input-icon"><IconUserField /></span>
                        <input
                          id="sh-reg-name"
                          type="text"
                          autoComplete="name"
                          placeholder="Nhập họ và tên của bạn"
                          value={regForm.fullName}
                          onChange={(e) => updateReg('fullName', e.target.value)}
                        />
                      </div>
                      {regErrors.fullName && <small className="sh-field-err">{regErrors.fullName}</small>}
                    </div>

                    <div className="sh-field">
                      <label htmlFor="sh-reg-phone">Số điện thoại</label>
                      <div className={`sh-input-shell ${regErrors.phone ? 'has-error' : ''}`}>
                        <span className="sh-input-icon"><IconPhoneField /></span>
                        <input
                          id="sh-reg-phone"
                          type="tel"
                          autoComplete="tel"
                          placeholder="0912345678"
                          value={regForm.phone}
                          onChange={(e) => updateReg('phone', e.target.value)}
                        />
                      </div>
                      {regErrors.phone && <small className="sh-field-err">{regErrors.phone}</small>}
                    </div>

                    <div className="sh-field">
                      <label htmlFor="sh-reg-email">Email</label>
                      <div className={`sh-input-shell ${regErrors.email ? 'has-error' : ''}`}>
                        <span className="sh-input-icon"><IconMailField /></span>
                        <input
                          id="sh-reg-email"
                          type="email"
                          autoComplete="email"
                          placeholder="ban@email.vn"
                          value={regForm.email}
                          onChange={(e) => updateReg('email', e.target.value)}
                        />
                      </div>
                      {regErrors.email && <small className="sh-field-err">{regErrors.email}</small>}
                    </div>

                    <div className="sh-field">
                      <label htmlFor="sh-reg-pass">Mật khẩu</label>
                      <div className={`sh-input-shell ${regErrors.password ? 'has-error' : ''}`}>
                        <span className="sh-input-icon"><IconLockField /></span>
                        <input
                          id="sh-reg-pass"
                          type={showRegPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Ít nhất 6 ký tự, gồm chữ và số"
                          value={regForm.password}
                          onChange={(e) => updateReg('password', e.target.value)}
                        />
                        <button
                          type="button"
                          className="sh-eye-btn"
                          aria-label={showRegPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                          onClick={() => setShowRegPassword((p) => !p)}
                        >
                          {showRegPassword ? <IconEyeOff /> : <IconEye />}
                        </button>
                      </div>
                      {regErrors.password && <small className="sh-field-err">{regErrors.password}</small>}
                    </div>

                    <div className="sh-field">
                      <label htmlFor="sh-reg-confirm">Xác nhận mật khẩu</label>
                      <div className={`sh-input-shell ${regErrors.confirmPassword ? 'has-error' : ''}`}>
                        <span className="sh-input-icon"><IconLockField /></span>
                        <input
                          id="sh-reg-confirm"
                          type={showRegPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Nhập lại mật khẩu"
                          value={regForm.confirmPassword}
                          onChange={(e) => updateReg('confirmPassword', e.target.value)}
                        />
                      </div>
                      {regErrors.confirmPassword && <small className="sh-field-err">{regErrors.confirmPassword}</small>}
                    </div>

                    <button type="submit" className="sh-submit-btn" disabled={submitting}>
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
                    <Link to={`/login${redirectQuery}`} className="sh-switch-link">
                      Đăng nhập ngay
                    </Link>
                  </p>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <Modal
        open={forgotOpen}
        title="Khôi phục mật khẩu"
        subtitle="Nhập email của bạn để nhận hướng dẫn đặt lại mật khẩu từ SportHub."
        icon={<PaperPlaneTilt size={20} weight="regular" aria-hidden="true" />}
        className="sh-forgot-modal"
        onClose={() => setForgotOpen(false)}
        footer={
          <>
            <Button variant="secondary" className="sh-forgot-close-btn" onClick={() => setForgotOpen(false)}>
              Đóng
            </Button>
            <Button
              className="sh-forgot-submit-btn"
              onClick={() => {
                const email = forgotInput.trim();
                if (!email) {
                  setForgotError('Vui lòng nhập địa chỉ email.');
                  return;
                }
                if (!/^\S+@\S+\.\S+$/.test(email)) {
                  setForgotError('Địa chỉ email không đúng định dạng.');
                  return;
                }
                setForgotError(undefined);
                toast.show(`Đã gửi hướng dẫn khôi phục mật khẩu tới ${email}.`, 'success');
                setForgotOpen(false);
              }}
            >
              <PaperPlaneTilt size={18} weight="regular" aria-hidden="true" />
              <span>Gửi yêu cầu</span>
            </Button>
          </>
        }
      >
        <div className="sh-forgot-body">
          <label htmlFor="sh-forgot-email" className="sh-forgot-label">
            Địa chỉ Email <span className="sh-required-star" aria-hidden="true">*</span>
          </label>
          <div className={`sh-forgot-input-wrap ${forgotError ? 'is-error' : ''}`}>
            <span className="sh-forgot-input-icon" aria-hidden="true">
              <Envelope size={20} weight="regular" />
            </span>
            <input
              id="sh-forgot-email"
              type="email"
              value={forgotInput}
              aria-invalid={!!forgotError}
              aria-describedby={forgotError ? 'sh-forgot-email-err' : 'sh-forgot-email-note'}
              onChange={(e) => {
                setForgotInput(e.target.value);
                if (forgotError) setForgotError(undefined);
              }}
              placeholder="khach@sporthub.vn"
            />
          </div>
          {forgotError && (
            <small id="sh-forgot-email-err" className="error-text">
              {forgotError}
            </small>
          )}
          <p id="sh-forgot-email-note" className="sh-forgot-note">
            <LockSimple size={16} weight="regular" aria-hidden="true" />
            <span>SportHub cam kết bảo mật thông tin và phản hồi trong tối đa 30 phút.</span>
          </p>
        </div>
      </Modal>
    </div>
  );
}
