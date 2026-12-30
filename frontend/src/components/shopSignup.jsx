import { Form, Input, Select, message } from "antd";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiPost, withImage } from "../config/api.js";
import AuthCard from "./AuthCard.jsx";
import divisions from "./division.jsx";
import ImageField from "./ImageField.jsx";

const required = (text) => ({ required: true, message: text });
const toOptions = (list) =>
  list.map((item) => {
    const name = item.name || item;
    return { value: name, label: name };
  });

const ShopSignupForm = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const division = Form.useWatch("division", form);
  const district = Form.useWatch("district", form);
  const districts =
    divisions.find(({ name }) => name === division)?.districts || [];
  const upzillas = districts.find(({ name }) => name === district)?.upzillas;

  const onFinish = async (values) => {
    setSaving(true);
    try {
      const response = await apiPost(
        "/shopSignUp",
        withImage(
          {
            name: values.shopName,
            license_no: values.shopLicense,
            phone_number: values.phoneNumber,
            password: values.password,
            address: [
              `House ${values.HouseNo}`,
              `Road ${values.roadNo}`,
              values.upzilla,
              values.district,
              values.division,
            ].join(", "),
          },
          values.image || [],
        ),
      );
      if (response.status === 200) {
        message.success("Shop created. You can log in now.");
        navigate("/login?as=shop");
      } else {
        message.error(
          response.status === 409
            ? "This license number already has a shop"
            : await response.text(),
        );
      }
    } catch (error) {
      console.error("Error:", error);
      message.error("Signup failed!");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthCard
      wide
      title="Open a shop"
      text="You will log in with your license number."
    >
      <Form
        form={form}
        name="shop_signup_form"
        layout="vertical"
        requiredMark="optional"
        onFinish={onFinish}
      >
        <div className="form-grid">
          <Form.Item
            className="wide"
            name="shopName"
            label="Shop name"
            rules={[required("Enter the shop name")]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="shopLicense"
            label="License number"
            rules={[required("Enter the license number")]}
          >
            <Input maxLength={30} />
          </Form.Item>
          <Form.Item
            name="phoneNumber"
            label="Phone number"
            rules={[
              required("Enter the phone number"),
              {
                pattern: /^\d{11}$/,
                message: "Phone number must be 11 digits",
              },
            ]}
          >
            <Input placeholder="01XXXXXXXXX" />
          </Form.Item>
          <Form.Item
            name="division"
            label="Division"
            rules={[required("Choose a division")]}
          >
            <Select
              options={toOptions(divisions)}
              onChange={() =>
                form.setFieldsValue({ district: undefined, upzilla: undefined })
              }
            />
          </Form.Item>
          <Form.Item
            name="district"
            label="District"
            rules={[required("Choose a district")]}
          >
            <Select
              disabled={!division}
              options={toOptions(districts)}
              onChange={() => form.setFieldValue("upzilla", undefined)}
            />
          </Form.Item>
          <Form.Item
            className="wide"
            name="upzilla"
            label="Upazila"
            rules={[required("Choose an upazila")]}
          >
            <Select disabled={!district} options={toOptions(upzillas || [])} />
          </Form.Item>
          <Form.Item
            name="roadNo"
            label="Road"
            rules={[required("Enter the road")]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="HouseNo"
            label="House"
            rules={[required("Enter the house number")]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            className="wide"
            name="password"
            label="Password"
            rules={[required("Choose a password")]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <ImageField label="Shop picture" />
        </div>
        <button type="submit" className="btn btn-block" disabled={saving}>
          Open shop
        </button>
      </Form>
      <p className="auth-switch">
        Already have a shop?{" "}
        <Link className="text-link" to="/login?as=shop">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
};

export default ShopSignupForm;
