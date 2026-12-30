import { Upload } from "antd";
import { imageUrl, showNoImage } from "../config/config.js";
import { save } from "./api.js";

const ProductImages = ({ product, path, onChange }) => {
  const send = async (...request) => {
    if (await save(...request)) onChange();
  };

  // antd calls this once per file. Send all files together with the last one.
  const upload = (file, files) => {
    if (file === files[files.length - 1]) {
      const body = new FormData();
      files.forEach((chosen) => body.append("images", chosen));
      send("POST", `${path}/images`, body, "Images added");
    }
    return false;
  };

  return (
    <section className="card">
      <h2>Images</h2>
      <div className="image-list">
        <figure>
          <img src={imageUrl(product.image)} onError={showNoImage} alt="" />
          <figcaption>Main image</figcaption>
        </figure>
        {product.images.map(({ id, image }) => (
          <figure key={id}>
            <img src={imageUrl(image)} onError={showNoImage} alt="" />
            <figcaption className="row-actions">
              <button
                type="button"
                className="text-link"
                onClick={() => send("POST", `/images/${id}/main`)}
              >
                Main
              </button>
              <button
                type="button"
                className="text-link"
                onClick={() =>
                  send("DELETE", `/images/${id}`, null, "Image deleted")
                }
              >
                Delete
              </button>
            </figcaption>
          </figure>
        ))}
      </div>
      <Upload
        multiple
        showUploadList={false}
        accept=".jpg,.jpeg,.png,.gif,.webp"
        beforeUpload={upload}
      >
        <button type="button" className="btn btn-outline btn-small">
          Add images
        </button>
      </Upload>
    </section>
  );
};

export default ProductImages;
