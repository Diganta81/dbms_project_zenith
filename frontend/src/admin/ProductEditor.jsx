import {
  AutoComplete,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  Upload,
} from "antd";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { readDescription } from "../config/html.js";
import { productPath, save, useLoad } from "./api.js";
import { searchLabel, useCategoryOptions } from "./categories.js";
import ProductImages from "./ProductImages.jsx";
import ProductVariants from "./ProductVariants.jsx";

const required = (text) => ({ required: true, message: text });

// Adds a product at /products/new and edits one at /products/<id>/<license>.
const ProductEditor = () => {
  const { id, license } = useParams();
  const isNew = !id;
  const path = isNew
    ? null
    : productPath({ product_id: id, shop_license: license });
  const navigate = useNavigate();
  const { data: product, reload } = useLoad(path);
  const { data: brands } = useLoad("/brand-names");
  const { data: shops } = useLoad(isNew ? "/shops" : null);
  const categories = useCategoryOptions();
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const description = useMemo(
    () => readDescription(product?.description).join("\n"),
    [product],
  );
  useEffect(() => {
    if (product) form.setFieldsValue({ ...product, description });
  }, [product, description, form]);

  const add = async ({ images = [], ...values }) => {
    const body = new FormData();
    Object.entries(values).forEach(([key, value]) =>
      body.append(key, value ?? ""),
    );
    images.forEach(({ originFileObj }) => body.append("images", originFileObj));
    const result = await save("POST", "/products", body, "Product added");
    if (result) {
      navigate(
        `/admin${productPath({ ...result, shop_license: values.shop_license })}`,
        { replace: true },
      );
    }
  };

  const update = async ({ stock, ...values }) => {
    const body = { ...values };
    // Only send these when they were changed: the stock may have been sold in
    // the meantime, and old descriptions have a layout we would lose.
    if (stock !== product.stock) body.stock = stock;
    if ((values.description || "") === description) delete body.description;
    if (await save("POST", path, body)) reload();
  };

  const submit = async (values) => {
    setSaving(true);
    await (isNew ? add(values) : update(values));
    setSaving(false);
  };

  if (!isNew && !product) return null;
  const hasVariants = product?.variant_list.length > 0;

  return (
    <>
      <div className="page-title">
        <div>
          <Link className="text-link" to="/admin/products">
            Products
          </Link>
          <h1>{isNew ? "Add product" : product.product_name}</h1>
          {!isNew && (
            <p className="muted">
              Product {product.product_id}, sold by {product.shop_name}
            </p>
          )}
        </div>
      </div>
      <div className={isNew ? "max-w-3xl" : "editor"}>
        <section className="card">
          <Form
            form={form}
            name="product"
            layout="vertical"
            requiredMark="optional"
            initialValues={{
              availability: true,
              discount: 0,
              low_stock_limit: 5,
            }}
            onFinish={submit}
          >
            <div className="form-grid">
              {isNew && (
                <Form.Item
                  className="wide"
                  name="shop_license"
                  label="Shop"
                  rules={[required("Choose the shop that sells it")]}
                >
                  <Select
                    showSearch
                    filterOption={searchLabel}
                    options={shops?.map((shop) => ({
                      value: shop.license_no,
                      label: `${shop.name} (${shop.license_no})`,
                    }))}
                  />
                </Form.Item>
              )}
              <Form.Item
                className="wide"
                name="product_name"
                label="Product name"
                rules={[required("Enter the product name")]}
              >
                <Input maxLength={1500} />
              </Form.Item>
              <Form.Item name="brand_name" label="Brand">
                <AutoComplete
                  filterOption={searchLabel}
                  options={brands?.map((name) => ({
                    value: name,
                    label: name,
                  }))}
                />
              </Form.Item>
              <Form.Item
                name="sub_id"
                label="Category"
                rules={[required("Choose a category")]}
              >
                <Select
                  showSearch
                  popupMatchSelectWidth={320}
                  filterOption={searchLabel}
                  options={categories}
                />
              </Form.Item>
              <Form.Item
                name="price"
                label="Price (Rs.)"
                rules={[required("Enter the price")]}
              >
                <InputNumber min={1} precision={0} />
              </Form.Item>
              <Form.Item
                name="discount"
                label="Discount (%)"
                rules={[required("Enter 0 for no discount")]}
              >
                <InputNumber min={0} max={99} precision={0} />
              </Form.Item>
              <Form.Item
                name="stock"
                label="Number in stock"
                extra={hasVariants && "The sum of the variants"}
                rules={[required("Enter the stock")]}
              >
                <InputNumber min={0} precision={0} disabled={hasVariants} />
              </Form.Item>
              <Form.Item
                name="low_stock_limit"
                label="Warn when stock is at or below"
                rules={[required("Enter a number")]}
              >
                <InputNumber min={0} precision={0} />
              </Form.Item>
              <Form.Item
                className="wide"
                name="description"
                label="Description"
              >
                <Input.TextArea rows={6} maxLength={3500} />
              </Form.Item>
              <Form.Item
                className="wide"
                name="availability"
                label="On sale"
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
              {isNew && (
                <Form.Item
                  className="wide"
                  name="images"
                  label="Images"
                  valuePropName="fileList"
                  getValueFromEvent={(event) => event?.fileList}
                  extra="Up to 8. The first one is the main image. JPG, PNG, GIF or WEBP, up to 5 MB each."
                >
                  <Upload
                    multiple
                    maxCount={8}
                    listType="picture"
                    accept=".jpg,.jpeg,.png,.gif,.webp"
                    beforeUpload={() => false}
                  >
                    <button type="button" className="btn btn-outline">
                      Choose images
                    </button>
                  </Upload>
                </Form.Item>
              )}
            </div>
            <button type="submit" className="btn" disabled={saving}>
              {isNew ? "Add product" : "Save changes"}
            </button>
            {isNew && (
              <p className="muted mt-3">
                You can add variants such as sizes after this step.
              </p>
            )}
          </Form>
        </section>
        {!isNew && (
          <div className="editor-side">
            <ProductImages product={product} path={path} onChange={reload} />
            <ProductVariants product={product} path={path} onChange={reload} />
          </div>
        )}
      </div>
    </>
  );
};

export default ProductEditor;
