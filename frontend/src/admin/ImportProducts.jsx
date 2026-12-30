import { Modal, Upload, message } from "antd";
import { useState } from "react";
import { apiPost } from "../config/api.js";
import { downloadCsv } from "./api.js";

const ImportProducts = ({ open, onClose, onDone }) => {
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);

  const close = () => {
    setFile(null);
    setErrors([]);
    onClose();
  };

  const send = async () => {
    setSaving(true);
    setErrors([]);
    const body = new FormData();
    body.append("file", file);
    try {
      const response = await apiPost("/admin/product-import", body);
      if (response.status === 200) {
        const { added, updated } = await response.json();
        message.success(`${added} products added, ${updated} changed`);
        window.dispatchEvent(new Event("admin-changed"));
        onDone();
        close();
      } else if (response.status === 422) {
        setErrors((await response.json()).errors);
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error importing products:", error);
      message.error("Could not import the file");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Import products"
      open={open}
      okText="Import"
      okButtonProps={{ disabled: !file, loading: saving }}
      onOk={send}
      onCancel={close}
    >
      <p>
        Use a CSV file. Rows with a product_id change that product, rows without
        one add a new product. An empty cell keeps the old value.
      </p>
      <p className="my-3">
        <button
          type="button"
          className="text-link"
          onClick={() =>
            downloadCsv("/product-export?template=1", "products-template.csv")
          }
        >
          Download an empty template
        </button>
      </p>
      <Upload
        accept=".csv"
        maxCount={1}
        fileList={file ? [file] : []}
        beforeUpload={(chosen) => {
          setFile(chosen);
          setErrors([]);
          return false; // sent with the Import button
        }}
        onRemove={() => setFile(null)}
      >
        <button type="button" className="btn btn-outline">
          Choose file
        </button>
      </Upload>
      {errors.length > 0 && (
        <div className="notice mt-4" role="alert">
          <strong>Nothing was imported. Please correct:</strong>
          <ul>
            {errors.map(({ line, text }) => (
              <li key={line}>
                Line {line}: {text}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
};

export default ImportProducts;
