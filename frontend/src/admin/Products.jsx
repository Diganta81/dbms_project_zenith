import { Popconfirm, Select, Table, Tag } from "antd";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { formatPrice } from "../config/format.js";
import {
  downloadCsv,
  paging,
  productPath,
  save,
  useFilters,
  useLoad,
} from "./api.js";
import { searchLabel, useCategoryOptions } from "./categories.js";
import ImportProducts from "./ImportProducts.jsx";
import ProductCell from "./ProductCell.jsx";
import SearchBox from "./SearchBox.jsx";
import StockLabel from "./StockLabel.jsx";

const Products = () => {
  const filters = useFilters();
  const { values, change, query } = filters;
  const { data, loading, reload } = useLoad(`/products?${query}`);
  const { data: brands } = useLoad("/brand-names");
  const { data: shops } = useLoad("/shops");
  const categories = useCategoryOptions(true);
  const [importing, setImporting] = useState(false);

  const brandOptions = useMemo(
    () => brands?.map((name) => ({ value: name, label: name })),
    [brands],
  );
  const shopOptions = useMemo(
    () =>
      shops?.map(({ license_no, name }) => ({
        value: license_no,
        label: `${name} (${license_no})`,
      })),
    [shops],
  );

  const remove = async (product) => {
    if (await save("DELETE", productPath(product), null, "Product deleted")) {
      reload();
    }
  };

  const columns = [
    {
      title: "Product",
      dataIndex: "product_name",
      render: (name, row) => (
        <ProductCell image={row.image} name={name} detail={row.brand_name} />
      ),
    },
    {
      title: "Category",
      dataIndex: "sub_category",
      render: (name, row) => (
        <>
          <p className="capitalize">{name || "None"}</p>
          <p className="muted">{row.main_category}</p>
        </>
      ),
    },
    { title: "Shop", dataIndex: "shop_name" },
    {
      title: "Price",
      dataIndex: "discounted_price",
      className: "number",
      render: (price, row) => (
        <>
          <p>{formatPrice(price)}</p>
          {row.discount > 0 && <p className="muted">{row.discount}% off</p>}
        </>
      ),
    },
    {
      title: "Stock",
      dataIndex: "stock",
      render: (stock, row) => (
        <>
          <StockLabel stock={stock} limit={row.low_stock_limit} />
          {!row.availability && <Tag>Not on sale</Tag>}
          {row.variants > 0 && <p className="muted">{row.variants} variants</p>}
        </>
      ),
    },
    {
      title: "",
      key: "actions",
      render: (_, row) => (
        <div className="row-actions">
          <Link className="text-link" to={`/admin${productPath(row)}`}>
            Edit
          </Link>
          <Popconfirm
            title="Delete this product?"
            description="Old orders keep it."
            okText="Delete"
            onConfirm={() => remove(row)}
          >
            <button type="button" className="text-link">
              Delete
            </button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="page-title">
        <div>
          <h1>Products</h1>
          {data && <p className="muted">{data.total} found</p>}
        </div>
        <div className="admin-actions">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => downloadCsv("/product-export", "products.csv")}
          >
            Export
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setImporting(true)}
          >
            Import
          </button>
          <Link className="btn" to="/admin/products/new">
            Add product
          </Link>
        </div>
      </div>
      <div className="admin-filters">
        <SearchBox
          placeholder="Name, brand or product id"
          value={values.search}
          onSearch={(search) => change({ search })}
        />
        <Select
          aria-label="Category"
          placeholder="All categories"
          allowClear
          showSearch
          popupMatchSelectWidth={300}
          filterOption={searchLabel}
          value={Number(values.category) || undefined}
          options={categories}
          onChange={(category) =>
            change({ category: category && String(category) })
          }
        />
        <Select
          aria-label="Brand"
          placeholder="All brands"
          allowClear
          showSearch
          value={values.brand}
          options={brandOptions}
          onChange={(brand) => change({ brand })}
        />
        <Select
          aria-label="Shop"
          placeholder="All shops"
          allowClear
          showSearch
          popupMatchSelectWidth={320}
          filterOption={searchLabel}
          value={values.shop}
          options={shopOptions}
          onChange={(shop) => change({ shop })}
        />
      </div>
      <div className="admin-table">
        <Table
          rowKey={productPath}
          loading={loading}
          columns={columns}
          dataSource={data?.rows}
          pagination={paging(data, filters)}
        />
      </div>
      <ImportProducts
        open={importing}
        onClose={() => setImporting(false)}
        onDone={reload}
      />
    </>
  );
};

export default Products;
