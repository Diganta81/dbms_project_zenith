import { DatePicker, Form, Input, message } from "antd";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiPost, withImage } from "../config/api.js";
import AuthCard from "./AuthCard.jsx";
import ImageField from "./ImageField.jsx";

const required = (text) => ({ required: true, message: text });

const SignupForm = () => {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const onFinish = async (values) => {
    setSaving(true);
    try {
      const response = await apiPost(
        "/customerSignUp",
        withImage(
          {
            name: `${values.firstName} ${values.lastName}`,
            phone_number: values.phoneNumber,
            e_mail: values.email,
            birthday: values.dob.format("YYYY-MM-DD"),
            password: values.password,
          },
          values.image || [],
        ),
      );
      if (response.status === 200) {
        message.success("Account created. You can log in now.");
        navigate("/login");
      } else {
        message.error(
          response.status === 409
            ? "This phone number already has an account"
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
      title="Create an account"
      text="You will log in with your phone number."
    >
      <Form
        name="signup_form"
        layout="vertical"
        requiredMark="optional"
        onFinish={onFinish}
      >
        <div className="form-grid">
          <Form.Item
            name="firstName"
            label="First name"
            rules={[required("Enter your first name")]}
          >
            <Input autoComplete="given-name" />
          </Form.Item>
          <Form.Item
            name="lastName"
            label="Last name"
            rules={[required("Enter your last name")]}
          >
            <Input autoComplete="family-name" />
          </Form.Item>
          <Form.Item
            name="phoneNumber"
            label="Phone number"
            rules={[
              required("Enter your phone number"),
              {
                pattern: /^\d{11}$/,
                message: "Phone number must be 11 digits",
              },
            ]}
          >
            <Input autoComplete="tel" placeholder="01XXXXXXXXX" />
          </Form.Item>
          <Form.Item
            name="email"
            label="E-mail"
            rules={[
              required("Enter your e-mail"),
              { type: "email", message: "Enter a valid e-mail address" },
            ]}
          >
            <Input autoComplete="email" />
          </Form.Item>
          <Form.Item
            name="dob"
            label="Date of birth"
            rules={[required("Choose your date of birth")]}
          >
            <DatePicker />
          </Form.Item>
          <Form.Item
            name="password"
            label="Password"
            rules={[required("Choose a password")]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <ImageField label="Profile picture" />
        </div>
        <button type="submit" className="btn btn-block" disabled={saving}>
          Create account
        </button>
      </Form>
      <p className="auth-switch">
        Already have an account?{" "}
        <Link className="text-link" to="/login">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
};

export default SignupForm;
