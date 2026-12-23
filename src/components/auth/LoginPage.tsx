import React, { useState, useEffect, useRef } from 'react';
import '../../css/auth/loginPage.css';
import { RefreshCw } from 'lucide-react';
import { AuthUser } from '../../types/auth';
import {
  authenticateWithGoogleCredential,
  getBackendApiUrl,
  getGoogleClientId,
} from '../../services/authService';
import jaipurImg from '../../assets/images/travel_jaipur_india_1791122087611.jpg';
import goaImg from '../../assets/images/travel_goa_india_1791122123022.jpg';
import keralaImg from '../../assets/images/travel_kerala_india_1791122106901.jpg';
import ladakhImg from '../../assets/images/travel_ladakh_india_1798018505089.jpg';
import udaipurImg from '../../assets/images/travel_udaipur_india_1798018506792.jpg';
import kyotoImg from '../../assets/images/travel_kyoto_japan_1791105996705.jpg';
import amalfiImg from '../../assets/images/travel_amalfi_italy_1791106011000.jpg';
import parisImg from '../../assets/images/travel_paris_france_1791106022821.jpg';
import baliImg from '../../assets/images/travel_bali_indonesia_1791106035048.jpg';
import santoriniImg from '../../assets/images/travel_santorini_greece_1798018505810.jpg';
import swissAlpsImg from '../../assets/images/travel_swiss_alps_1798018505831.jpg';

const BACKGROUND_SLIDES = [
  { src: jaipurImg, alt: 'Hawa Mahal in Jaipur, India' },
  { src: santoriniImg, alt: 'Caldera sunset in Santorini, Greece' },
  { src: ladakhImg, alt: 'Pangong Tso lake in Ladakh, India' },
  { src: kyotoImg, alt: 'Temples and streets in Kyoto, Japan' },
  { src: udaipurImg, alt: 'Lake Pichola and City Palace in Udaipur, India' },
  { src: swissAlpsImg, alt: 'Alpine lake in the Swiss Alps, Switzerland' },
  { src: goaImg, alt: 'Coastline in Goa, India' },
  { src: amalfiImg, alt: 'Cliffside coast in Amalfi, Italy' },
  { src: keralaImg, alt: 'Backwaters in Kerala, India' },
  { src: parisImg, alt: 'Cityscape in Paris, France' },
  { src: baliImg, alt: 'Terraces and coast in Bali, Indonesia' },
];

const SLIDE_INTERVAL_MS = 4500;

interface LoginPageProps {
  onLoginSuccess: (user: AuthUser, token: string) => void;
  onCancel?: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement | null,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              width?: number | string;
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              logo_alignment?: 'left' | 'center';
            }
          ) => void;
          prompt: (notification?: (notification: any) => void) => void;
        };
      };
    };
  }
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [slideState, setSlideState] = useState<{ active: number; prev: number | null }>({
    active: 0,
    prev: null,
  });
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [gisLoaded, setGisLoaded] = useState<boolean>(false);

  const googleButtonRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideState((current) => ({
        active: (current.active + 1) % BACKGROUND_SLIDES.length,
        prev: current.active,
      }));
    }, SLIDE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, []);

  const handleGoogleCredential = async (credential: string) => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const backendUrl = getBackendApiUrl();
      const result = await authenticateWithGoogleCredential(credential, backendUrl);
      onLoginSuccess(result.user, result.token);
    } catch (err: any) {
      const rawMessage = err?.message || 'Unable to sign in with Google.';
      if (
        rawMessage.includes('Failed to fetch') ||
        rawMessage.includes('NetworkError') ||
        rawMessage.includes('ERR_CONNECTION_REFUSED')
      ) {
        setErrorMessage('Unable to reach the sign-in server. Please try again later.');
      } else {
        setErrorMessage(rawMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let checkInterval: ReturnType<typeof setInterval> | undefined;
    const clientId = getGoogleClientId();

    const initGis = () => {
      if (window.google?.accounts?.id && googleButtonRef.current) {
        try {
          window.google.accounts.id.initialize({
            client_id: clientId,
            callback: (response: { credential: string }) => {
              if (response.credential) {
                handleGoogleCredential(response.credential);
              }
            },
          });

          googleButtonRef.current.innerHTML = '';
          window.google.accounts.id.renderButton(googleButtonRef.current, {
            theme: 'outline',
            size: 'large',
            width: 320,
            text: 'continue_with',
            shape: 'rectangular',
            logo_alignment: 'left',
          });

          setGisLoaded(true);
        } catch (e) {
          console.warn('Google sign-in initialization error:', e);
        }
      }
    };

    if (window.google?.accounts?.id) {
      initGis();
    } else {
      checkInterval = setInterval(() => {
        if (window.google?.accounts?.id) {
          initGis();
          if (checkInterval) clearInterval(checkInterval);
        }
      }, 300);
    }

    return () => {
      if (checkInterval) clearInterval(checkInterval);
    };
  }, []);

  const handleCustomGoogleClick = () => {
    if (window.google?.accounts?.id) {
      window.google.accounts.id.prompt((notification) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          setErrorMessage('Google sign-in prompt was closed or blocked.');
        }
      });
    } else {
      setErrorMessage('Google sign-in is unavailable right now.');
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
  };

  return (
    <div className="auth-page">
      <div className="auth-bg-slider" aria-hidden="true">
        {BACKGROUND_SLIDES.map((slide, index) => {
          const isActive = index === slideState.active;
          const isPrev = index === slideState.prev && !isActive;
          const stateClass = isActive ? 'is-active' : isPrev ? 'is-prev' : '';
          return (
            <img
              key={slide.alt}
              src={slide.src}
              alt={slide.alt}
              referrerPolicy="no-referrer"
              className={`auth-bg-image ${stateClass}`}
            />
          );
        })}
      </div>
      <div className="auth-bg-scrim" aria-hidden="true" />

      <div className="auth-card">
        <form onSubmit={handleFormSubmit} className="auth-form">
          <div className="auth-field">
            <label htmlFor="login-username" className="auth-label">
              Username
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              className="auth-input"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="login-password" className="auth-label">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="auth-input"
            />
          </div>

          <button
            type="submit"
            disabled
            className="auth-signin-btn"
          >
            Sign in
          </button>
        </form>

        <div className="auth-divider" aria-hidden="true">
          <span className="auth-divider-line" />
          <span className="auth-divider-text">or</span>
          <span className="auth-divider-line" />
        </div>

        <div className="auth-google-section">
          <div
            ref={googleButtonRef}
            className={`auth-google-rendered ${isLoading ? 'loading' : ''}`}
          />

          {(!gisLoaded || !googleButtonRef.current?.children.length) && (
            <button
              type="button"
              disabled={isLoading}
              onClick={handleCustomGoogleClick}
              className="auth-google-btn"
            >
              <svg className="auth-google-svg" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>
          )}

          {isLoading && (
            <div className="auth-loading-overlay">
              <RefreshCw size={16} className="auth-loading-spinner" />
              <span>Signing in...</span>
            </div>
          )}
        </div>

        {errorMessage && (
          <p className="auth-error-text" role="alert">
            {errorMessage}
          </p>
        )}
      </div>
    </div>
  );
};
