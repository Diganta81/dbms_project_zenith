import { Form, Input, InputNumber, Select, message } from "antd";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiPost, withImage } from "../config/api.js";
import AuthCard from "./AuthCard.jsx";
import { useData } from "./Datacontext.jsx";
import ImageField from "./ImageField.jsx";
import { saleOptions } from "../config/sale_options.js";

const required = (text) => ({ required: true, message: text });
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const AddProduct = () => {
  const navigate = useNavigate();
  const { categoryData } = useData();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const category = Form.useWatch("category", form);
  const subcategories =
    categoryData.find(({ key }) => key === category)?.value || [];

  const handleSubmit = async (values) => {
    setSaving(true);
    try {
      const response = await apiPost(
        "/shop/add_product",
        withImage(
          {
            product_name: values.product_name,
            brand_name: values.brand_name,
            price: values.price,
            availability: values.availability,
            sub_id: values.sub_id,
            discount: values.discount,
            stock: values.stock,
          },
          values.image || [],
        ),
      );
      if (response.status === 200) {
        message.success("Product added");
        navigate("/shopProfile");
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error during create:", error);
      message.error("Product not added");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthCard wide title="Add product" text="It goes on sale right away.">
      <Form
        form={form}
        name="product"
        layout="vertical"
        requiredMark="optional"
        initialValues={{ availability: true }}
        onFinish={handleSubmit}
      >
        <div className="form-grid">
          <Form.Item
            className="wide"
            name="product_name"
            label="Product name"
            rules={[required("Enter the product name")]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="brand_name" label="Brand">
            <Input />
          </Form.Item>
          <Form.Item
            name="availability"
            label="On sale"
            rules={[required("Choose one")]}
          >
            <Select options={saleOptions} />
          </Form.Item>
          <Form.Item
            name="category"
            label="Category"
            rules={[required("Choose a category")]}
          >
            <Select
              showSearch
              options={categoryData.map(({ key }) => ({
                value: key,
                label: capitalize(key),
              }))}
              onChange={() => form.setFieldValue("sub_id", undefined)}
            />
          </Form.Item>
          <Form.Item
            name="sub_id"
            label="Subcategory"
            rules={[required("Choose a subcategory")]}
          >
            <Select
              disabled={!category}
              options={subcategories.map(({ id, cat }) => ({
                value: id,
                label: capitalize(cat),
              }))}
            />
          </Form.Item>
          <Form.Item
            name="price"
            label="Price (Rs.)"
            rules={[required("Enter the price")]}
          >
            <InputNumber min={1} />
          </Form.Item>
          <Form.Item name="discount" label="Discount (%)">
            <InputNumber min={0} max={99} />
          </Form.Item>
          <Form.Item
            className="wide"
            name="stock"
            label="Number in stock"
            rules={[required("Enter how many you have")]}
          >
            <InputNumber min={0} precision={0} />
          </Form.Item>
          <ImageField label="Photo" />
        </div>
        <div className="flex gap-3">
          <button type="submit" className="btn" disabled={saving}>
            Add product
          </button>
          <Link className="btn btn-outline" to="/shopProfile">
            Cancel
          </Link>
        </div>
      </Form>
    </AuthCard>
  );
};

export default AddProduct;
