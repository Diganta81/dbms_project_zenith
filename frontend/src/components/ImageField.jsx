import { UploadOutlined } from "@ant-design/icons";
import { Form, Upload } from "antd";

// Form field "image". Send it with withImage() from config/api.js.
const ImageField = ({ label }) => (
  <Form.Item
    className="wide"
    name="image"
    label={label}
    valuePropName="fileList"
    getValueFromEvent={(event) => event?.fileList}
    extra="JPG, PNG, GIF or WEBP, up to 5 MB"
  >
    <Upload
      accept=".jpg,.jpeg,.png,.gif,.webp"
      maxCount={1}
      beforeUpload={() => false} // sent together with the form
    >
      <button type="button" className="btn btn-outline">
        <UploadOutlined /> Choose image
      </button>
    </Upload>
  </Form.Item>
);

export default ImageField;
