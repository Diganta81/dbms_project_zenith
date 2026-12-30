import { Form, Input, message } from "antd";
import { useState } from "react";
import { Navigate } from "react-router-dom";
import AuthCard from "../components/AuthCard.jsx";
import { useData } from "../components/Datacontext.jsx";
import { adminRequest } from "./api.js";

const AdminLogin = () => {
  const { adminName, startSession } = useData();
  const [saving, setSaving] = useState(false);

  const handleLogin = async (values) => {
    setSaving(true);
    try {
      startSession("admin", await adminRequest("POST", "/login", values));
    } catch (error) {
      message.error(error.message);
      setSaving(false);
    }
  };

  if (adminName) return <Navigate to="/admin" replace />;
  return (
    <div className="grid min-h-screen">
      <AuthCard title="Zenith admin" text="Log in to manage the shop.">
        <Form
          name="admin"
          layout="vertical"
          requiredMark={false}
          onFinish={handleLogin}
        >
          <Form.Item
            name="username"
            label="Username"
            rules={[{ required: true, message: "Enter your username" }]}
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
      </AuthCard>
    </div>
  );
};

export default AdminLogin;
