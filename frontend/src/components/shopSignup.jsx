import { PlusOutlined } from "@ant-design/icons";
import { Button, Form, Input, Select, Upload, message } from "antd";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import divisions from "./division"; // Assuming you have divisions data in a separate file
import { apiPost, withImage } from "../config/api.js";

const { Option } = Select;

const ShopSignupForm = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [fileList, setFileList] = useState([]);
  const [districtOptions, setDistrictOptions] = useState([]);
  const [upzillaOptions, setUpzillaOptions] = useState([]);

  const onFinish = async (values) => {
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
          fileList,
        ),
      );
      // message.success("Signup successful!");
      if (response.status == 200) {
        navigate("/login");
        message.success("Signup successful!");
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error:", error);
      message.error("Signup failed!");
    }
  };

  const onDivisionChange = (value) => {
    const division = divisions.find((div) => div.name === value);
    setDistrictOptions(
      division ? division.districts.map((dist) => dist.name) : [],
    );
    setUpzillaOptions([]);
    form.setFieldsValue({ district: undefined, upzilla: undefined });
  };

  const onDistrictChange = (value) => {
    const selectedDivision = form.getFieldValue("division");
    const division = divisions.find((div) => div.name === selectedDivision);
    const district = division
      ? division.districts.find((dist) => dist.name === value)
      : null;
    setUpzillaOptions(district ? district.upzillas : []);
    form.setFieldsValue({ upzilla: undefined });
  };

  const onUploadChange = ({ fileList: newFileList }) => {
    setFileList(newFileList);
  };

  const normFile = (e) => {
    if (Array.isArray(e)) {
      return e;
    }
    return e && e.fileList;
  };

  const uploadProps = {
    onChange: onUploadChange,
    beforeUpload: () => false, // To prevent upload immediately
    fileList,
  };

  return (
    <Form
      form={form}
      name="shop_signup_form"
      onFinish={onFinish}
      labelCol={{ span: 8 }}
      wrapperCol={{ span: 16 }}
    >
      <Form.Item
        name="shopName"
        label="Shop Name"
        rules={[{ required: true, message: "Please input the shop name!" }]}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name="phoneNumber"
        label="Phone Number"
        rules={[
          { required: true, message: "Please input the phone number!" },
          { pattern: /^\d{11}$/, message: "Phone number must be 11 digits" },
        ]}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name="shopLicense"
        label="Shop License"
        rules={[{ required: true, message: "Please input the shop license!" }]}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name="division"
        label="Division"
        rules={[{ required: true, message: "Please select the division!" }]}
      >
        <Select onChange={onDivisionChange}>
          {divisions.map((division) => (
            <Option key={division.name} value={division.name}>
              {division.name}
            </Option>
          ))}
        </Select>
      </Form.Item>
      <Form.Item
        name="district"
        label="District"
        rules={[{ required: true, message: "Please select the district!" }]}
      >
        <Select onChange={onDistrictChange}>
          {districtOptions.map((district) => (
            <Option key={district} value={district}>
              {district}
            </Option>
          ))}
        </Select>
      </Form.Item>
      <Form.Item
        name="upzilla"
        label="Upzilla"
        rules={[{ required: true, message: "Please select the upzilla!" }]}
      >
        <Select>
          {upzillaOptions.map((upzilla) => (
            <Option key={upzilla} value={upzilla}>
              {upzilla}
            </Option>
          ))}
        </Select>
      </Form.Item>
      <Form.Item
        name="roadNo"
        label="Road No"
        rules={[{ required: true, message: "Please input the road name!" }]}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name="HouseNo"
        label="House No"
        rules={[{ required: true, message: "Please input the House No!" }]}
      >
        <Input />
      </Form.Item>
      <Form.Item
        name="password"
        label="Password"
        rules={[{ required: true, message: "Please input your password!" }]}
      >
        <Input.Password />
      </Form.Item>
      {/* <Form.Item
        name="shopImage"
        label="Shop Image"
        valuePropName="fileList"
        getValueFromEvent={normFile}
      >
        <Upload {...uploadProps} listType="picture-card">
          <Button icon={<PlusOutlined />}>Upload</Button>
        </Upload>
      </Form.Item> */}
      <Form.Item
        name="image"
        label="Upload Image"
        valuePropName="fileList"
        getValueFromEvent={normFile}
      >
        <Upload
          {...uploadProps}
          accept=".jpg,.jpeg,.png,.gif,.webp"
          maxCount={1}
        >
          <Button icon={<PlusOutlined />}>Click to Upload</Button>
        </Upload>
      </Form.Item>
      <Form.Item wrapperCol={{ offset: 8, span: 16 }}>
        <Button type="primary" htmlType="submit">
          Sign Up
        </Button>
      </Form.Item>
    </Form>
  );
};

export default ShopSignupForm;
