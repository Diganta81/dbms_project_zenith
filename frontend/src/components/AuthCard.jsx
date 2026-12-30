import "../styles/login.css";

const AuthCard = ({ title, text, wide = false, children }) => (
  <div className="auth-page">
    <div className={`card auth-card ${wide ? "is-wide" : ""}`}>
      <h1>{title}</h1>
      {text && <p className="muted">{text}</p>}
      {children}
    </div>
  </div>
);

export default AuthCard;
