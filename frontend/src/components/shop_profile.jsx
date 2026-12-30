import { ShopOutlined } from "@ant-design/icons";
import { Avatar, Input, Pagination, Popconfirm, Select, message } from "antd";
import { useCallback, useEffect, useState } from "react";
import { FiPlus } from "react-icons/fi";
import { Link } from "react-router-dom";
import { apiPost } from "../config/api.js";
import { imageUrl, showNoImage } from "../config/config.js";
import { isInStock, priceNumber } from "../config/format.js";
import "../styles/customerProfile.css";
import "../styles/productCard.css";
import "../styles/shopProfile.css";
import { useData } from "./Datacontext.jsx";
import EmptyState from "./EmptyState.jsx";
import Order from "./order.jsx";
import Price from "./Price.jsx";

const PAGE_SIZE = 12;

const sorters = {
  low: (a, b) => priceNumber(a) - priceNumber(b),
  high: (a, b) => priceNumber(b) - priceNumber(a),
};

const ShopProfile = () => {
  const { shopData } = useData();
  const [view, setView] = useState("products");
  const [products, setProducts] = useState();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("default");
  const [page, setPage] = useState(1);

  const fetchProducts = useCallback(async () => {
    try {
      const response = await apiPost("/shop_show_products");
      if (response.status === 200) {
        setProducts(await response.json());
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error loading products:", error);
      message.error("Could not load your products");
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleDelete = async (product_id) => {
    try {
      const response = await apiPost("/shop_delete_product", { product_id });
      if (response.status === 200) {
        message.success("Product deleted");
        fetchProducts();
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error during delete:", error);
      message.error("Could not delete the product");
    }
  };

  const found = (products || []).filter(({ product_name }) =>
    product_name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  if (sorters[sort]) found.sort(sorters[sort]);
  // Deleting the last product of a page must not leave an empty page behind.
  const lastPage = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const currentPage = Math.min(page, lastPage);
  const visible = found.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const tab = (name, label) => (
    <button
      type="button"
      className={view === name ? "active" : ""}
      aria-current={view === name}
      onClick={() => setView(name)}
    >
      {label}
    </button>
  );

  return (
    <div className="container page">
      <div className="page-title">
        <div className="shop-head">
          <Avatar
            size={72}
            src={shopData.image && imageUrl(shopData.image)}
            icon={<ShopOutlined />}
          />
          <div>
            <h1>{shopData.name}</h1>
            <p className="muted">{shopData.address}</p>
          </div>
        </div>
        <Link className="btn add-product-link" to="/addProduct">
          <FiPlus /> Add product
        </Link>
      </div>

      <div className="account">
        <nav className="account-nav" aria-label="Shop">
          {tab("products", "Products")}
          {tab("orders", "Orders")}
        </nav>

        {view === "orders" && <Order />}

        {view === "products" && products?.length === 0 && (
          <EmptyState
            title="No products yet"
            text="Add your first product to start selling."
            link="/addProduct"
            linkText="Add product"
          />
        )}

        {view === "products" && products?.length > 0 && (
          <section>
            <div className="shop-tools">
              <Input
                allowClear
                placeholder="Search your products"
                aria-label="Search your products"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
              <Select
                aria-label="Sort"
                value={sort}
                onChange={setSort}
                options={[
                  { value: "default", label: "Default order" },
                  { value: "low", label: "Price: low to high" },
                  { value: "high", label: "Price: high to low" },
                ]}
              />
            </div>
            {visible.length === 0 && (
              <EmptyState title="No product with that name" />
            )}
            <div className="product-grid">
              {visible.map((product) => (
                <article
                  key={product.id}
                  className="product-card shop-product-card"
                >
                  <div className="product-card-image">
                    <img
                      src={imageUrl(product.image)}
                      onError={showNoImage}
                      alt=""
                      loading="lazy"
                    />
                    {!isInStock(product) && (
                      <span className="stock-label">Out of stock</span>
                    )}
                  </div>
                  <div className="product-card-details">
                    <p className="product-card-brand">{product.brand_name}</p>
                    <h3 className="shop-product-name">
                      {product.product_name}
                    </h3>
                    <Price product={product} />
                    <p className="muted">{product.stock} in stock</p>
                  </div>
                  <div className="shop-product-actions">
                    <Link
                      className="btn btn-outline btn-small"
                      to="/update"
                      state={{ product }}
                    >
                      Edit
                    </Link>
                    <Popconfirm
                      title="Delete this product?"
                      okText="Delete"
                      onConfirm={() => handleDelete(product.id)}
                    >
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                      >
                        Delete
                      </button>
                    </Popconfirm>
                  </div>
                </article>
              ))}
            </div>
            {lastPage > 1 && (
              <div className="shop-pages">
                <Pagination
                  current={currentPage}
                  pageSize={PAGE_SIZE}
                  total={found.length}
                  showSizeChanger={false}
                  onChange={setPage}
                />
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default ShopProfile;
