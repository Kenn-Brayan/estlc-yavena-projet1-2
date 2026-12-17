// web-react/src/components/Login.jsx
// Écran de connexion/création de compte inspiré d'Instagram Web.
// Utilise ToastStack et HeaderIcon (common.jsx) ; App.jsx fournit les états du formulaire.
import { HeaderIcon, ToastStack } from './common.jsx';
import { ENCRYPTION_ENABLED } from '../crypto.js';

export function Login({
  draftUser, setDraftUser, draftPassword, setDraftPassword,
  authMode, setAuthMode, setLoginError, loginError, onSubmit, toasts
}) {
  const isCreate = authMode === 'create';

  return (
    <main className="login-page">
      <div className="login-stack">
        <form className="login-card" onSubmit={onSubmit}>
          <div className="brand-mark" aria-hidden="true">
            <HeaderIcon type="logo" size={30} />
          </div>
          <h1 className="login-wordmark">PNT Chat</h1>
          <p className="login-description">
            {isCreate
              ? 'Créez un compte pour rejoindre les discussions en direct et vos groupes.'
              : 'Connectez-vous pour retrouver vos messages privés, groupes et diffusions.'}
          </p>

          <div className="login-fields">
            <input
              id="username"
              aria-label="Nom d’utilisateur"
              value={draftUser}
              onChange={(event) => setDraftUser(event.target.value)}
              placeholder="Nom d’utilisateur (ex. Alice, Brian, Michel)"
              autoComplete="username"
              required
            />
            <input
              id="password"
              aria-label="Mot de passe"
              type="password"
              value={draftPassword}
              onChange={(event) => setDraftPassword(event.target.value)}
              placeholder="Mot de passe"
              autoComplete={isCreate ? 'new-password' : 'current-password'}
              required
            />
          </div>

          <button className="button button-primary login-submit" type="submit">
            {isCreate ? 'Créer un compte' : 'Se connecter'}
          </button>

          <div className="login-or" aria-hidden="true">
            <span />
            <b>OU</b>
            <span />
          </div>

          <p className={`login-security-note ${ENCRYPTION_ENABLED ? 'encrypted' : 'unencrypted'}`}>
            <HeaderIcon type="lock" size={14} />
            <span>{ENCRYPTION_ENABLED ? 'Chiffrement ECDH + AES-256 actif' : 'Mode démonstration en clair'}</span>
          </p>

          {loginError && <p className="login-error">{loginError}</p>}
        </form>

        <section className="login-switch-card">
          <span>{isCreate ? 'Vous avez déjà un compte ?' : 'Vous n’avez pas de compte ?'}</span>
          <button
            type="button"
            className="auth-mode-toggle"
            onClick={() => {
              setAuthMode((mode) => (mode === 'login' ? 'create' : 'login'));
              setLoginError('');
            }}
          >
            {isCreate ? 'Connectez-vous' : 'Inscrivez-vous'}
          </button>
        </section>
      </div>
      <ToastStack toasts={toasts} />
    </main>
  );
}
