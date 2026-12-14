import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useStrings, type Dictionary } from '../i18n/react';
import { trackAnalyticsEvent } from '../lib/analytics';
import {
  clearToken,
  getToken,
  saveToken,
  TOKEN_CLEARED_EVENT,
  validateToken,
} from '../lib/token';

/**
 * Fine-grained token: it defaults to read-only access to public repositories
 * and needs no permissions. (A classic token with `public_repo` would grant
 * write access to every public repo.) Unsupported pre-fill params are ignored.
 */
const NEW_TOKEN_URL =
  'https://github.com/settings/personal-access-tokens/new?name=GitHub%20Skills%20Scanner&description=Read-only%20public%20data%20for%20hiring-github-profile&expires_in=90';

interface Strings {
  emptyError: string;
  rejectedError: string;
  addTitle: string;
  addButton: string;
  activeTitle: string;
  activeButton: string;
  heading: string;
  withoutLabel: string;
  withoutText: string;
  withLabel: string;
  withText: string;
  add: string;
  validating: string;
  cancel: string;
  createLink: string;
  step1: string;
  step2: ReactNode;
  step3: ReactNode;
  step4: string;
  storedNote: string;
  activeValid: string;
  activeLimit: string;
  activeLimitSuffix: string;
  remove: string;
  close: string;
}

const STRINGS = {
  en: {
    emptyError: 'Token cannot be empty',
    rejectedError:
      'GitHub rejected this token. Check that it is copied in full and not expired.',
    addTitle: 'Add GitHub token to unlock fast scanning (5000 req/hr instead of 60)',
    addButton: '🔓 Add Token',
    activeTitle: 'Authenticated with GitHub token (5000 req/hr)',
    activeButton: '✅ Token Active',
    heading: 'GitHub Personal Access Token',
    withoutLabel: 'Without token:',
    withoutText: ' 60 requests/hour, fast basic analysis',
    withLabel: 'With token:',
    withText: ' 5,000 requests/hour, detailed analysis',
    add: '✓ Add',
    validating: '⏳ Validating...',
    cancel: '✕ Cancel',
    createLink: 'Create a token on GitHub →',
    step1: 'Enter any name and pick an expiration.',
    step2: (
      <>
        Keep <strong>Repository access: Public repositories</strong> (read-only).
      </>
    ),
    step3: (
      <>
        <strong>Don't add permissions</strong> — none are needed, the scanner
        reads public data only.
      </>
    ),
    step4: 'Click Generate token, copy it and paste it above.',
    storedNote: 'Kept in this browser and never sent to our server.',
    activeValid: '✅ Token is active and valid',
    activeLimit: '5,000 requests/hour',
    activeLimitSuffix: ' available',
    remove: '🔒 Remove Token',
    close: '✕ Close',
  },
  ru: {
    emptyError: 'Токен не может быть пустым',
    rejectedError:
      'GitHub отклонил этот токен. Проверьте, что он скопирован полностью и не истёк.',
    addTitle:
      'Добавьте токен GitHub для быстрого сканирования (5000 запросов в час вместо 60)',
    addButton: '🔓 Добавить токен',
    activeTitle: 'Используется токен GitHub (5000 запросов в час)',
    activeButton: '✅ Токен активен',
    heading: 'GitHub Personal Access Token',
    withoutLabel: 'Без токена:',
    withoutText: ' 60 запросов в час, быстрый базовый анализ',
    withLabel: 'С токеном:',
    withText: ' 5 000 запросов в час, подробный анализ',
    add: '✓ Добавить',
    validating: '⏳ Проверяем...',
    cancel: '✕ Отмена',
    createLink: 'Создать токен на GitHub →',
    step1: 'Введите любое название и выберите срок действия.',
    step2: (
      <>
        Оставьте <strong>Repository access: Public repositories</strong> (только
        чтение).
      </>
    ),
    step3: (
      <>
        <strong>Не добавляйте разрешения</strong> — они не нужны, сканер читает
        только публичные данные.
      </>
    ),
    step4: 'Нажмите Generate token, скопируйте токен и вставьте его выше.',
    storedNote: 'Хранится только в этом браузере и не отправляется на наш сервер.',
    activeValid: '✅ Токен активен и действителен',
    activeLimit: '5 000 запросов в час',
    activeLimitSuffix: ' доступно',
    remove: '🔒 Удалить токен',
    close: '✕ Закрыть',
  },
} satisfies Dictionary<Strings>;

interface TokenInputProps {
  onTokenChange?: (token: string | null) => void;
}

export function TokenInput({ onTokenChange }: TokenInputProps) {
  const s = useStrings(STRINGS);
  const [token, setToken] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setToken(getToken());
    sync();
    // The app removes a token GitHub rejected (expired or revoked)
    window.addEventListener(TOKEN_CLEARED_EVENT, sync);
    return () => window.removeEventListener(TOKEN_CLEARED_EVENT, sync);
  }, []);

  const handleAdd = async () => {
    if (!inputValue.trim()) {
      setError(s.emptyError);
      return;
    }

    setIsValidating(true);
    setError(null);

    const isValid = await validateToken(inputValue);
    if (!isValid) {
      setError(s.rejectedError);
      setIsValidating(false);
      return;
    }

    saveToken(inputValue);
    setToken(inputValue);
    setInputValue('');
    setIsOpen(false);
    setIsValidating(false);
    trackAnalyticsEvent('token_saved', {
      has_token: true,
      source: 'token_modal',
      token_source: 'pat',
    });
    onTokenChange?.(inputValue);
  };

  const handleRemove = () => {
    clearToken();
    setToken(null);
    setInputValue('');
    trackAnalyticsEvent('token_removed', {
      has_token: false,
      source: 'token_modal',
      token_source: 'pat',
    });
    onTokenChange?.(null);
  };

  return (
    <div className='token-input'>
      {!token ? (
        <button
          type='button'
          className='btn-secondary'
          onClick={() => {
            const nextIsOpen = !isOpen;
            if (nextIsOpen) {
              trackAnalyticsEvent('token_modal_opened', {
                has_token: false,
              });
            }
            setIsOpen(nextIsOpen);
          }}
          title={s.addTitle}
        >
          {s.addButton}
        </button>
      ) : (
        <button
          type='button'
          className='btn-secondary btn-active'
          onClick={() => {
            const nextIsOpen = !isOpen;
            if (nextIsOpen) {
              trackAnalyticsEvent('token_modal_opened', {
                has_token: true,
              });
            }
            setIsOpen(nextIsOpen);
          }}
          title={s.activeTitle}
        >
          {s.activeButton}
        </button>
      )}

      {isOpen && (
        <div className='token-modal'>
          <div className='token-modal-content'>
            <h3>{s.heading}</h3>

            {!token ? (
              <>
                <p className='token-info'>
                  <strong>{s.withoutLabel}</strong>
                  {s.withoutText}
                  <br />
                  <strong>{s.withLabel}</strong>
                  {s.withText}
                </p>

                <div className='token-input-field'>
                  <input
                    type='password'
                    value={inputValue}
                    onChange={(e) => {
                      setInputValue(e.target.value);
                      setError(null);
                    }}
                    placeholder='github_pat_… or ghp_…'
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        handleAdd();
                      }
                    }}
                  />
                  {error && <span className='token-error'>{error}</span>}
                </div>

                <div className='token-actions'>
                  <button
                    type='button'
                    onClick={handleAdd}
                    disabled={isValidating}
                  >
                    {isValidating ? s.validating : s.add}
                  </button>
                  <button type='button' onClick={() => setIsOpen(false)}>
                    {s.cancel}
                  </button>
                </div>

                <div className='token-hint'>
                  <a
                    href={NEW_TOKEN_URL}
                    target='_blank'
                    rel='noreferrer'
                  >
                    {s.createLink}
                  </a>
                  {/* An empty permissions form looks like a mistake; it is the point */}
                  <ol className='token-steps'>
                    <li>{s.step1}</li>
                    <li>{s.step2}</li>
                    <li>{s.step3}</li>
                    <li>{s.step4}</li>
                  </ol>
                  <small>
                    {s.storedNote}
                  </small>
                </div>
              </>
            ) : (
              <>
                <p className='token-info token-active'>
                  {s.activeValid}
                  <br />
                  <strong>{s.activeLimit}</strong>
                  {s.activeLimitSuffix}
                </p>
                <div className='token-actions'>
                  <button
                    type='button'
                    onClick={handleRemove}
                    className='btn-danger'
                  >
                    {s.remove}
                  </button>
                  <button type='button' onClick={() => setIsOpen(false)}>
                    {s.close}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <style>{`
        .token-input {
          position: relative;
        }

        .btn-secondary {
          padding: 0.75rem 1.5rem;
          background: #161b22;
          border: 1px solid #30363d;
          border-radius: 8px;
          cursor: pointer;
          font-size: 1rem;
          font-weight: 500;
          transition: all 0.2s;
          color: #e6edf3;
          white-space: nowrap;
        }

        .btn-secondary:hover {
          background: #1c2128;
          border-color: #58a6ff;
        }

        .btn-secondary.btn-active {
          border-color: #3fb950;
          color: white;
        }

        .btn-danger {
          background: #da3633;
          color: white;
          border: none;
        }

        .btn-danger:hover {
          background: #f85149;
        }

        .token-modal {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.8);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }

        .token-modal-content {
          background: #161b22;
          border: 1px solid #30363d;
          border-radius: 8px;
          padding: 1.5rem;
          max-width: 400px;
          width: 90%;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
          color: #e6edf3;
        }

        .token-modal-content h3 {
          margin: 0 0 1rem 0;
          font-size: 1.1rem;
          color: #e6edf3;
        }

        .token-info {
          background: #0d1117;
          padding: 1rem;
          border-radius: 6px;
          margin: 1rem 0;
          font-size: 0.85rem;
          line-height: 1.4;
          border-left: 3px solid #58a6ff;
          color: #8b949e;
        }

        .token-info.token-active {
          background: #0d2d1a;
          border-left-color: #3fb950;
          color: #a4d65e;
        }

        .token-input-field {
          margin: 1rem 0;
        }

        .token-input-field input {
          width: 100%;
          padding: 0.75rem;
          border: 1px solid #30363d;
          border-radius: 6px;
          font-size: 0.9rem;
          font-family: 'Courier New', monospace;
          box-sizing: border-box;
          background: #0d1117;
          color: #e6edf3;
        }

        .token-input-field input:focus {
          outline: none;
          border-color: #58a6ff;
          box-shadow: 0 0 0 3px rgba(88, 166, 255, 0.2);
        }

        .token-input-field input::placeholder {
          color: #8b949e;
        }

        .token-error {
          display: block;
          color: #f85149;
          font-size: 0.85rem;
          margin-top: 0.5rem;
        }

        .token-actions {
          display: flex;
          gap: 0.75rem;
          margin: 1.5rem 0;
        }

        .token-actions button {
          flex: 1;
          padding: 0.75rem;
          border: 1px solid #30363d;
          border-radius: 6px;
          background: #0d1117;
          color: #e6edf3;
          cursor: pointer;
          font-size: 0.9rem;
          transition: all 0.2s;
        }

        .token-actions button:hover {
          background: #161b22;
          border-color: #58a6ff;
          color: #79c0ff;
        }

        .token-actions button:first-child {
          background: #238636;
          color: white;
          border-color: #238636;
        }

        .token-actions button:first-child:hover {
          background: #2ea043;
        }

        .token-actions button:first-child:disabled {
          background: #363b42;
          color: #8b949e;
          cursor: not-allowed;
        }

        .token-hint {
          font-size: 0.8rem;
          color: #8b949e;
          margin: 1rem 0 0 0;
          line-height: 1.4;
        }

        .token-hint a {
          color: #58a6ff;
          text-decoration: none;
        }

        .token-steps {
          margin: 0.5rem 0;
          padding-left: 1.1rem;
          list-style: decimal;
        }

        .token-steps li + li {
          margin-top: 0.2rem;
        }

        .token-steps strong {
          color: #c9d1d9;
        }

        .token-hint a:hover {
          text-decoration: underline;
          color: #79c0ff;
        }
      `}</style>
    </div>
  );
}
