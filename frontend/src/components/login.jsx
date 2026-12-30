import { Form, Input, Segmented, message } from "antd";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiPost } from "../config/api.js";
import AuthCard from "./AuthCard.jsx";
import { useData } from "./Datacontext.jsx";

const roles = {
  customer: {
    path: "/customerlogin",
    field: "phone_number",
    label: "Phone number",
    signup: "/userSignup",
    next: "/",
  },
  shop: {
    path: "/shoplogin",
    field: "license_no",
    label: "License number",
    signup: "/shopSignup",
    next: "/shopProfile",
  },
};

// /login is for customers, /login?as=shop for shops.
function Login() {
  const { startSession } = useData();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const role = params.get("as") === "shop" ? "shop" : "customer";
  const { path, field, label, signup, next } = roles[role];
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const changeRole = (value) => {
    form.resetFields();
    setParams(value === "shop" ? { as: "shop" } : {}, { replace: true });
  };

  const handleLogin = async (values) => {
    setSaving(true);
    try {
      const response = await apiPost(path, values);
      if (response.status === 200) {
        startSession(role, await response.json());
        message.success("Login successful");
        navigate(next);
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error during login:", error);
      message.error("Login failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthCard title="Log in">
      <Segmented
        block
        value={role}
        onChange={changeRole}
        options={[
          { value: "customer", label: "Customer" },
          { value: "shop", label: "Shop" },
        ]}
      />
      <Form
        form={form}
        name="login"
        layout="vertical"
        requiredMark={false}
        onFinish={handleLogin}
      >
        <Form.Item
          key={field}
          name={field}
          label={label}
          rules={[
            { required: true, message: `Enter your ${label.toLowerCase()}` },
          ]}
        >
          <Input autoComplete="username" />
        </Form.Item>
        <Form.Item
          name="password"
          label="Password"
          rules={[{ required: true, message: "Enter your password" }]}
        >
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <button type="submit" className="btn btn-block" disabled={saving}>
          Log in
        </button>
      </Form>
      <p className="auth-switch">
        New to Zenith?{" "}
        <Link className="text-link" to={signup}>
          {role === "shop" ? "Open a shop" : "Create an account"}
        </Link>
      </p>
    </AuthCard>
  );
}

export default Login;
