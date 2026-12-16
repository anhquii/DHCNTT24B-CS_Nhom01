import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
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
  X,
} from '@phosphor-icons/react'
import { routes, type Role } from '../../app/routes'
import { ApiError } from '../../lib/apiClient'
import { authApi } from './authApi'
import { useAuth } from './authContext'
import type { RegisterRequest } from './types'
import {
  normalizePhone,
  validateLogin,
  validateRegister,
  type FieldErrors,
} from './validation'
import './AuthPage.css'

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
]

const REMEMBER_KEY = 'sporthub.remember_username'

interface AuthPageProps {
  mode: 'login' | 'register'
}

export function AuthPage({ mode }: AuthPageProps) {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const redirectParam = searchParams.get('redirect')

  // UC-02: Đăng nhập
  const [username, setUsername] = useState<string>(() => localStorage.getItem(REMEMBER_KEY) ?? '')
  const [password, setPassword] = useState<string>('')
  const [showPassword, setShowPassword] = useState<boolean>(false)
  const [remember, setRemember] = useState<boolean>(true)
  const [loginErrors, setLoginErrors] = useState<{ username?: string; password?: string }>({})

  // UC-01: Đăng ký
  const [regForm, setRegForm] = useState<RegisterRequest>({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [showRegPassword, setShowRegPassword] = useState<boolean>(false)
  const [regErrors, setRegErrors] = useState<FieldErrors<RegisterRequest>>({})

  const [submitting, setSubmitting] = useState<boolean>(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [forgotOpen, setForgotOpen] = useState<boolean>(false)
  const [forgotInput, setForgotInput] = useState<string>('')
  const [forgotError, setForgotError] = useState<string | undefined>(undefined)

  const redirectAfterAuth = (role: Role) => {
    if (redirectParam && redirectParam.startsWith('/')) {
      void navigate(redirectParam, { replace: true })
      return
    }
    void navigate(role === 'OWNER' ? routes.ownerSchedule : routes.courtSchedule, {
      replace: true,
    })
  }

  const focusFirstInvalid = (form: HTMLFormElement) => {
    window.setTimeout(() => {
      form.querySelector<HTMLElement>('[aria-invalid="true"], .has-error input')?.focus()
    }, 0)
  }

  const handleLoginSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    setApiError(null)
    setNotice(null)

    const errs = validateLogin(username, password)
    setLoginErrors(errs)
    if (Object.keys(errs).length > 0) {
      focusFirstInvalid(form)
      return
    }

    setSubmitting(true)
    try {
      const res = await authApi.login({ username: username.trim(), password })
      if (remember) localStorage.setItem(REMEMBER_KEY, username.trim())
      else localStorage.removeItem(REMEMBER_KEY)
      signIn(res)
      redirectAfterAuth(res.user.role)
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError(`${err.message} (${err.code})`)
        if (err.fieldErrors.username?.[0] || err.fieldErrors.password?.[0]) {
          setLoginErrors({
            username: err.fieldErrors.username?.[0],
            password: err.fieldErrors.password?.[0],
          })
        }
      } else {
        setApiError('Đăng nhập thất bại. Vui lòng thử lại.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleRegisterSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    setApiError(null)
    setNotice(null)

    const errs = validateRegister(regForm)
    setRegErrors(errs)
    if (Object.keys(errs).length > 0) {
      focusFirstInvalid(form)
      return
    }

    setSubmitting(true)
    try {
      const payload: RegisterRequest = {
        ...regForm,
        fullName: regForm.fullName.trim(),
        phone: normalizePhone(regForm.phone),
        email: regForm.email.trim(),
      }
      const res = await authApi.register(payload)
      signIn(res)
      redirectAfterAuth(res.user.role)
    } catch (err) {
      if (err instanceof ApiError) {
        const msg = `${err.message} (${err.code})`
        setApiError(msg)
        const nextFieldErrors: FieldErrors<RegisterRequest> = {}
        if (err.fieldErrors.fullName?.[0]) nextFieldErrors.fullName = err.fieldErrors.fullName[0]
        if (err.fieldErrors.phone?.[0]) nextFieldErrors.phone = err.fieldErrors.phone[0]
        if (err.fieldErrors.email?.[0]) nextFieldErrors.email = err.fieldErrors.email[0]
        if (err.fieldErrors.password?.[0]) nextFieldErrors.password = err.fieldErrors.password[0]
        if (err.code === 'E-SportHub-012') nextFieldErrors.phone = msg
        if (err.code === 'E-SportHub-014') nextFieldErrors.email = msg
        if (Object.keys(nextFieldErrors).length > 0) {
          setRegErrors((prev) => ({ ...prev, ...nextFieldErrors }))
        }
      } else {
        setApiError('Đăng ký tài khoản thất bại.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const updateReg = (key: keyof RegisterRequest, val: string) => {
    setRegForm((prev) => ({ ...prev, [key]: val }))
    if (regErrors[key]) setRegErrors((prev) => ({ ...prev, [key]: undefined }))
    if (apiError) setApiError(null)
  }

  const handleForgotSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const email = forgotInput.trim()
    if (!email) {
      setForgotError('Vui lòng nhập địa chỉ email.')
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setForgotError('Địa chỉ email không đúng định dạng.')
      return
    }
    setForgotError(undefined)
    setForgotOpen(false)
    setNotice(`Đã ghi nhận yêu cầu khôi phục mật khẩu cho ${email}.`)
  }

  const redirectQuery = redirectParam ? `?redirect=${encodeURIComponent(redirectParam)}` : ''

  return (
    <div className="sh-auth-viewport">
      <Link to={routes.courtSchedule} className="sh-auth-home-back">
        <span aria-hidden="true">←</span>
        <span>Về lịch sân</span>
      </Link>

      {/* Ảnh nền sân cầu lông toàn khung */}
      <div className="sh-arena-backdrop" aria-hidden="true">
        <img src="/images/dangnhap.png" alt="" className="sh-arena-photo" />
        <div className="sh-arena-vignette" />
        <div className="sh-shuttle-trail" />
      </div>

      {/* Đường cắt chéo xanh & mảng tối bên phải */}
      <svg
        className="sh-diagonal-svg"
        viewBox="0 0 1600 900"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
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

      <main className="sh-auth-layout">
        {/* Cột trái: Giới thiệu */}
        <section className="sh-hero-col" aria-label="Giới thiệu SportHub">
          <div className="sh-hero-top">
            <div className="sh-hero-badge">
              <Racquet size={15} weight="regular" aria-hidden="true" />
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
                    <CheckCircle size={22} weight="regular" aria-hidden="true" />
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
                      <Racquet size={22} weight="regular" />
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

                  {notice && (
                    <div className="sh-alert-success" role="status">
                      {notice}
                    </div>
                  )}
                  {apiError && (
                    <div className="sh-alert-error" role="alert">
                      {apiError}
                    </div>
                  )}

                  <form className="sh-form" onSubmit={handleLoginSubmit} noValidate>
                    <div className="sh-field">
                      <label htmlFor="sh-login-user">Số điện thoại / Email</label>
                      <div className={`sh-input-shell ${loginErrors.username ? 'has-error' : ''}`}>
                        <span className="sh-input-icon" aria-hidden="true">
                          <User size={17} weight="regular" />
                        </span>
                        <input
                          id="sh-login-user"
                          type="text"
                          autoComplete="username"
                          aria-invalid={!!loginErrors.username}
                          placeholder="Nhập số điện thoại hoặc email của bạn"
                          value={username}
                          onChange={(e) => {
                            setUsername(e.target.value)
                            if (loginErrors.username) {
                              setLoginErrors((p) => ({ ...p, username: undefined }))
                            }
                            if (apiError) setApiError(null)
                          }}
                        />
                      </div>
                      {loginErrors.username && (
                        <small className="sh-field-err">{loginErrors.username}</small>
                      )}
                    </div>

                    <div className="sh-field">
                      <div className="sh-label-row">
                        <label htmlFor="sh-login-pass">Mật khẩu</label>
                        <button
                          type="button"
                          className="sh-forgot-btn"
                          onClick={() => {
                            setForgotInput(username.includes('@') ? username.trim() : '')
                            setForgotError(undefined)
                            setForgotOpen(true)
                          }}
                        >
                          Quên mật khẩu?
                        </button>
                      </div>
                      <div className={`sh-input-shell ${loginErrors.password ? 'has-error' : ''}`}>
                        <span className="sh-input-icon" aria-hidden="true">
                          <Lock size={17} weight="regular" />
                        </span>
                        <input
                          id="sh-login-pass"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          aria-invalid={!!loginErrors.password}
                          placeholder="Nhập mật khẩu"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value)
                            if (loginErrors.password) {
                              setLoginErrors((p) => ({ ...p, password: undefined }))
                            }
                            if (apiError) setApiError(null)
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
                        <small className="sh-field-err">{loginErrors.password}</small>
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
                      <span className="sh-remember-label">Ghi nhớ tên đăng nhập</span>
                    </label>

                    <button type="submit" className="sh-submit-btn" disabled={submitting}>
                      <span className="sh-submit-label">
                        <span>{submitting ? 'ĐANG XỬ LÝ...' : 'ĐĂNG NHẬP'}</span>
                        {!submitting && <span aria-hidden="true">→</span>}
                      </span>
                    </button>
                  </form>

                  <p className="sh-switch-prompt">
                    Bạn chưa có tài khoản?{' '}
                    <Link to={`${routes.register}${redirectQuery}`} className="sh-switch-link">
                      Đăng ký ngay
                    </Link>
                  </p>
                </>
              ) : (
                <>
                  <div className="sh-welcome is-compact">
                    <div className="sh-reg-heading-row">
                      <Link
                        to={`${routes.login}${redirectQuery}`}
                        className="sh-reg-back"
                        aria-label="Quay lại đăng nhập"
                        title="Quay lại đăng nhập"
                      >
                        ←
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
                        <span className="sh-input-icon" aria-hidden="true">
                          <User size={17} weight="regular" />
                        </span>
                        <input
                          id="sh-reg-name"
                          type="text"
                          autoComplete="name"
                          aria-invalid={!!regErrors.fullName}
                          placeholder="Nhập họ và tên của bạn"
                          value={regForm.fullName}
                          onChange={(e) => updateReg('fullName', e.target.value)}
                        />
                      </div>
                      {regErrors.fullName && (
                        <small className="sh-field-err">{regErrors.fullName}</small>
                      )}
                    </div>

                    <div className="sh-field">
                      <label htmlFor="sh-reg-phone">Số điện thoại</label>
                      <div className={`sh-input-shell ${regErrors.phone ? 'has-error' : ''}`}>
                        <span className="sh-input-icon" aria-hidden="true">
                          <Phone size={17} weight="regular" />
                        </span>
                        <input
                          id="sh-reg-phone"
                          type="tel"
                          autoComplete="tel"
                          aria-invalid={!!regErrors.phone}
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
                        <span className="sh-input-icon" aria-hidden="true">
                          <Envelope size={17} weight="regular" />
                        </span>
                        <input
                          id="sh-reg-email"
                          type="email"
                          autoComplete="email"
                          aria-invalid={!!regErrors.email}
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
                        <span className="sh-input-icon" aria-hidden="true">
                          <Lock size={17} weight="regular" />
                        </span>
                        <input
                          id="sh-reg-pass"
                          type={showRegPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          aria-invalid={!!regErrors.password}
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
                          {showRegPassword ? (
                            <EyeSlash size={18} weight="regular" aria-hidden="true" />
                          ) : (
                            <Eye size={18} weight="regular" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      {regErrors.password && (
                        <small className="sh-field-err">{regErrors.password}</small>
                      )}
                    </div>

                    <div className="sh-field">
                      <label htmlFor="sh-reg-confirm">Xác nhận mật khẩu</label>
                      <div
                        className={`sh-input-shell ${regErrors.confirmPassword ? 'has-error' : ''}`}
                      >
                        <span className="sh-input-icon" aria-hidden="true">
                          <Lock size={17} weight="regular" />
                        </span>
                        <input
                          id="sh-reg-confirm"
                          type={showRegPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          aria-invalid={!!regErrors.confirmPassword}
                          placeholder="Nhập lại mật khẩu"
                          value={regForm.confirmPassword}
                          onChange={(e) => updateReg('confirmPassword', e.target.value)}
                        />
                      </div>
                      {regErrors.confirmPassword && (
                        <small className="sh-field-err">{regErrors.confirmPassword}</small>
                      )}
                    </div>

                    <button type="submit" className="sh-submit-btn" disabled={submitting}>
                      <span className="sh-submit-label">
                        <span>{submitting ? 'ĐANG ĐĂNG KÝ...' : 'ĐĂNG KÝ TÀI KHOẢN'}</span>
                        {!submitting && <span aria-hidden="true">→</span>}
                      </span>
                    </button>
                  </form>

                  <p className="sh-switch-prompt">
                    Đã có tài khoản?{' '}
                    <Link to={`${routes.login}${redirectQuery}`} className="sh-switch-link">
                      Đăng nhập ngay
                    </Link>
                  </p>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      {forgotOpen && (
        <div
          className="sh-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sh-forgot-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setForgotOpen(false)
          }}
        >
          <div className="sh-modal-panel">
            <div className="sh-modal-header">
              <div>
                <h3 id="sh-forgot-title">Khôi phục mật khẩu</h3>
                <p>Nhập email của bạn để nhận hướng dẫn đặt lại mật khẩu từ SportHub.</p>
              </div>
              <button
                type="button"
                className="sh-modal-close"
                aria-label="Đóng"
                onClick={() => setForgotOpen(false)}
              >
                <X size={18} weight="regular" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleForgotSubmit} noValidate>
              <div className="sh-forgot-body">
                <label htmlFor="sh-forgot-email" className="sh-forgot-label">
                  Địa chỉ Email <span aria-hidden="true">*</span>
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
                    onChange={(e) => {
                      setForgotInput(e.target.value)
                      if (forgotError) setForgotError(undefined)
                    }}
                    placeholder="khach@sporthub.vn"
                  />
                </div>
                {forgotError && <small className="sh-forgot-error">{forgotError}</small>}
                <p className="sh-forgot-note">
                  <LockSimple size={16} weight="regular" aria-hidden="true" />
                  <span>SportHub cam kết bảo mật thông tin và phản hồi trong tối đa 30 phút.</span>
                </p>
              </div>

              <div className="sh-modal-footer">
                <button
                  type="button"
                  className="sh-modal-btn-secondary"
                  onClick={() => setForgotOpen(false)}
                >
                  Đóng
                </button>
                <button type="submit" className="sh-modal-btn-primary">
                  <PaperPlaneTilt size={16} weight="regular" aria-hidden="true" />
                  <span>Gửi yêu cầu</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
