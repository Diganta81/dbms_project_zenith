import { Checkbox, Rate } from "antd";
import { useEffect, useMemo, useState } from "react";
import { FiX } from "react-icons/fi";
import { Link } from "react-router-dom";
import { imageUrl, showNoImage } from "../config/config.js";
import { isInStock, priceNumber } from "../config/format.js";
import { readSpecification } from "../config/html.js";
import { loadProducts } from "../config/recommend.js";
import {
  clearCompared,
  isSame,
  toggleCompared,
  useCompared,
} from "../config/savedProducts.js";
import "../styles/compare.css";
import EmptyState from "./EmptyState.jsx";
import Price from "./Price.jsx";

const stockText = (product) => {
  if (!isInStock(product)) return "Out of stock";
  return product.stock <= 5 ? `Only ${product.stock} left` : "In stock";
};

// One row for every detail that at least one product has, those that most
// products share first.
const specificationRows = (products) => {
  const specs = products.map(
    (product) => new Map(readSpecification(product.specification)),
  );
  const count = (name) => specs.filter((spec) => spec.has(name)).length;
  return [...new Set(specs.flatMap((spec) => [...spec.keys()]))]
    .sort((a, b) => count(b) - count(a))
    .map((name) => ({ name, values: specs.map((spec) => spec.get(name)) }));
};

const Compare = () => {
  const chosen = useCompared();
  const [loaded, setLoaded] = useState();
  const [failed, setFailed] = useState(false);
  const [onlyDifferent, setOnlyDifferent] = useState(false);

  // Removing a product needs no new data, so this only runs once.
  useEffect(() => {
    let current = true;
    loadProducts(chosen)
      .then((result) => current && setLoaded(result))
      .catch((error) => {
        console.error("Error loading the comparison:", error);
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const products = useMemo(
    () =>
      loaded?.filter((product) => chosen.some((item) => isSame(item, product))),
    [loaded, chosen],
  );

  const rows = useMemo(() => {
    if (!products) return [];
    const all = [
      { name: "Brand", values: products.map((item) => item.brand_name) },
      { name: "Shop", values: products.map((item) => item.shop_name) },
      { name: "Availability", values: products.map(stockText) },
      ...specificationRows(products),
    ];
    return all.map((row) => ({
      ...row,
      different: new Set(row.values).size > 1,
    }));
  }, [products]);

  let content;
  if (failed) {
    content = (
      <EmptyState
        title="The comparison could not be loaded"
        text="Check your connection and try again."
      />
    );
  } else if (chosen.length && !products) {
    content = <p className="muted">Loading products</p>;
  } else if (!products?.length) {
    content = (
      <EmptyState
        title="Nothing to compare yet"
        text="Choose Compare on 2 to 4 products."
        link="/deals"
        linkText="See the deals"
      />
    );
  } else {
    const lowest = Math.min(...products.map(priceNumber));
    const hasLowest = products.some((item) => priceNumber(item) > lowest);
    content = (
      <>
        {products.length === 1 && (
          <p className="compare-note muted">
            Add another product to see the differences.
          </p>
        )}
        <div className="compare-scroll">
          <table className="compare-table">
            <thead>
              <tr>
                <td />
                {products.map((product) => (
                  <th
                    key={`${product.product_id}-${product.shop_license}`}
                    scope="col"
                  >
                    <button
                      type="button"
                      className="compare-remove"
                      aria-label={`Remove ${product.product_name}`}
                      onClick={() => toggleCompared(product)}
                    >
                      <FiX />
                    </button>
                    <Link to="/productDetails" state={{ product }}>
                      <img
                        src={imageUrl(product.image)}
                        onError={showNoImage}
                        alt=""
                      />
                      <span>{product.product_name}</span>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Price</th>
                {products.map((product) => (
                  <td key={`${product.product_id}-${product.shop_license}`}>
                    <Price product={product} />
                    {hasLowest && priceNumber(product) === lowest && (
                      <p className="compare-lowest">Lowest price</p>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Rating</th>
                {products.map((product) => (
                  <td key={`${product.product_id}-${product.shop_license}`}>
                    {product.review_count ? (
                      <>
                        <Rate
                          disabled
                          allowHalf
                          value={Math.round(product.rating * 2) / 2}
                        />
                        <p className="muted">
                          {product.rating} ({product.review_count})
                        </p>
                      </>
                    ) : (
                      <span className="muted">No reviews yet</span>
                    )}
                  </td>
                ))}
              </tr>
              {rows
                .filter((row) => !onlyDifferent || row.different)
                .map(({ name, values, different }) => (
                  <tr key={name} className={different ? "is-different" : ""}>
                    <th scope="row">{name}</th>
                    {values.map((value, index) => (
                      <td
                        key={`${products[index].product_id}-${products[index].shop_license}`}
                      >
                        {value || <span className="muted">Not given</span>}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  return (
    <div className="container page">
      <div className="page-title">
        <h1>Compare products</h1>
        {products?.length > 1 && (
          <div className="compare-tools">
            <Checkbox
              checked={onlyDifferent}
              onChange={(event) => setOnlyDifferent(event.target.checked)}
            >
              Only show differences
            </Checkbox>
            <button type="button" className="text-link" onClick={clearCompared}>
              Clear all
            </button>
          </div>
        )}
      </div>
      {content}
    </div>
  );
};

export default Compare;
