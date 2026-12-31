import { Select } from "antd";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiGet, apiPost } from "../config/api.js";
import { priceNumber } from "../config/format.js";
import "../styles/productDisplay.css";
import { useData } from "./Datacontext.jsx";
import EmptyState from "./EmptyState.jsx";
import ProductGrid from "./ProductGrid.jsx";

const PAGE_SIZE = 24;

const sorters = {
  low: (a, b) => priceNumber(a) - priceNumber(b),
  high: (a, b) => priceNumber(b) - priceNumber(a),
};

const categoryName = (categories, id) => {
  for (const { key, value } of categories) {
    if (value[0].name === id) return key;
    const subcategory = value.find((item) => item.id === id);
    if (subcategory) return `${key}: ${subcategory.cat}`;
  }
  return "Products";
};

// Used for search results (?q=), a category (?category=) and the deals.
const ProductDisplay = ({ deals = false }) => {
  const { categoryData } = useData();
  const [params] = useSearchParams();
  const query = params.get("q") || "";
  const category = Number(params.get("category"));

  const [products, setProducts] = useState();
  const [failed, setFailed] = useState(false);
  const [sort, setSort] = useState("default");
  const [brand, setBrand] = useState();
  const [shown, setShown] = useState(PAGE_SIZE);

  useEffect(() => {
    let current = true; // ignore the answer to an older search
    setProducts(undefined);
    setFailed(false);
    setSort("default");
    setBrand(undefined);
    setShown(PAGE_SIZE);
    const load = async () => {
      try {
        let response;
        if (deals) response = await apiGet("/deals");
        else if (category)
          response = await apiPost("/productsundersubcategory", {
            sub_id: category,
          });
        else response = await apiPost("/searchbar", { text: query });
        const ok = response.status === 200;
        const result = ok ? await response.json() : [];
        if (current) {
          setFailed(!ok);
          setProducts(result);
        }
      } catch (error) {
        console.error("Error loading products:", error);
        if (current) {
          setFailed(true);
          setProducts([]);
        }
      }
    };
    load();
    return () => {
      current = false;
    };
  }, [deals, category, query]);

  const brands = useMemo(
    () =>
      [...new Set((products || []).map((product) => product.brand_name))]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
        .map((name) => ({ value: name, label: name })),
    [products],
  );

  const visible = useMemo(() => {
    if (!products) return undefined;
    const list = brand
      ? products.filter((product) => product.brand_name === brand)
      : [...products];
    return sorters[sort] ? list.sort(sorters[sort]) : list;
  }, [products, brand, sort]);

  // Related products get their own heading below the exact results.
  const main = visible?.filter((product) => !product.related);
  const related = visible?.filter((product) => product.related) || [];
  const split = main?.length > 0 && related.length > 0;
  const first = split ? main : visible;

  let title = `Results for “${query}”`;
  if (deals) title = "Deals";
  else if (category) title = categoryName(categoryData, category);

  return (
    <div className="container page product-display">
      <div className="page-title">
        <div>
          <h1>{title}</h1>
          <p className="muted">
            {visible
              ? `${first.length} ${first.length === 1 ? "product" : "products"}`
              : "Loading products"}
          </p>
        </div>
        {products?.length > 1 && (
          <div className="product-filters">
            <Select
              aria-label="Brand"
              placeholder="All brands"
              allowClear
              showSearch
              value={brand}
              onChange={(value) => {
                setBrand(value);
                setShown(PAGE_SIZE);
              }}
              options={brands}
            />
            <Select
              aria-label="Sort"
              value={sort}
              onChange={setSort}
              options={[
                {
                  value: "default",
                  label: deals ? "Biggest discount" : "Recommended",
                },
                { value: "low", label: "Price: low to high" },
                { value: "high", label: "Price: high to low" },
              ]}
            />
          </div>
        )}
      </div>

      {visible?.length === 0 ? (
        <EmptyState
          title={failed ? "Products could not be loaded" : "No products found"}
          text={
            failed
              ? "Check your connection and try again."
              : "Try a shorter word, or browse the categories above."
          }
          link="/deals"
          linkText="See the deals"
        />
      ) : (
        <ProductGrid products={first?.slice(0, shown)} />
      )}

      {first?.length > shown && (
        <div className="show-more">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setShown(shown + PAGE_SIZE)}
          >
            Show more products
          </button>
        </div>
      )}

      {split && (
        <section className="related-products">
          <div className="page-title">
            <h2>Related products</h2>
          </div>
          <ProductGrid products={related.slice(0, 12)} />
        </section>
      )}
    </div>
  );
};

export default ProductDisplay;
