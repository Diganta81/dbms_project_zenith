import { FiX } from "react-icons/fi";
import { Link, useLocation } from "react-router-dom";
import { imageUrl, showNoImage } from "../config/config.js";
import {
  clearCompared,
  toggleCompared,
  useCompared,
} from "../config/savedProducts.js";
import "../styles/compare.css";

// Stays at the bottom of the page while products are chosen to compare.
const CompareBar = () => {
  const products = useCompared();
  const { pathname } = useLocation();
  if (!products.length || pathname === "/compare") return null;

  return (
    <aside className="compare-bar" aria-label="Products to compare">
      <div className="container">
        <ul>
          {products.map((product) => (
            <li key={`${product.product_id}-${product.shop_license}`}>
              <img
                src={imageUrl(product.image)}
                onError={showNoImage}
                alt={product.product_name}
              />
              <button
                type="button"
                aria-label={`Remove ${product.product_name}`}
                onClick={() => toggleCompared(product)}
              >
                <FiX />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="text-link" onClick={clearCompared}>
          Clear
        </button>
        {products.length > 1 ? (
          <Link className="btn btn-small" to="/compare">
            Compare {products.length}
          </Link>
        ) : (
          <p className="muted">Choose one more</p>
        )}
      </div>
    </aside>
  );
};

export default CompareBar;
