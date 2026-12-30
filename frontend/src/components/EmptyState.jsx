import { Link } from "react-router-dom";

const EmptyState = ({ title, text, link, linkText }) => (
  <div className="empty-state">
    <h2>{title}</h2>
    {text && <p className="muted">{text}</p>}
    {link && (
      <Link className="btn" to={link}>
        {linkText}
      </Link>
    )}
  </div>
);

export default EmptyState;
