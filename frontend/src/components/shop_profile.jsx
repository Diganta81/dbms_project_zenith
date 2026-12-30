import React, { useEffect, useState } from "react";
import { FaEllipsisV } from "react-icons/fa";
import { IoMdAddCircle } from "react-icons/io";
import { useNavigate } from "react-router-dom";
import "../styles/shopProfile.css";
import { useData } from "./Datacontext.jsx";
import Footer from "./footer.jsx";
import Header from "./header.jsx";
import Order from "./order.jsx";
import { API_URL, imageUrl } from "../config/config.js";
import { message } from "antd";
const ShopProfile = () => {
  const {
    shopData,
    setShopData,
    setShopLicense,
    setOrderData,
    setClickedProduct,
  } = useData();
  const { address, license_no, name } = shopData;
  const [orderClicked, setOrderClicked] = useState(false);
  const navigate = useNavigate();
  const [shopProducts, setShopProducts] = useState([]);
  const [openMenuId, setOpenMenuId] = useState(null);

  const fetchProducts = async () => {
    try {
      const response = await fetch(`${API_URL}/shop_show_products`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ license_No: license_no }),
      });
      if (response.status == 200) {
        setShopProducts(await response.json());
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error during show:", error);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [license_no]);


  const [currentIndex, setCurrentIndex] = useState(0);
  // Deleting the last item of a page must not leave an empty page behind.
  const pageStart = currentIndex < shopProducts.length ? currentIndex : 0;
  const visibleProducts = shopProducts.slice(pageStart, pageStart + 5);

  const handlePrevious = () => {
    setCurrentIndex(Math.max(0, pageStart - 5));
  };
  const handleItemClick = () => {
    setOrderClicked(false);
  };
  const handleOrderClick = () => {
    const temp = !orderClicked;
    setOrderClicked(temp);
    if (temp == true) {
      handleOrder();
    }
  };
  const handleOrder = async () => {
    setShopLicense(license_no);
    try {
      const response = await fetch(`${API_URL}/show_orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ shop_license: license_no }),
      });
      if (response.status == 200) {
        setOrderData(await response.json());
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error during show:", error);
    }
  };

  const handleNext = () => {
    if (pageStart + 5 < shopProducts.length) setCurrentIndex(pageStart + 5);
  };

  function truncateText(text, maxLength) {
    if (text.length > maxLength) {
      return text.substring(0, maxLength) + "...";
    }
    return text;
  }

  const handleProductShow = (product) => {
    setClickedProduct(product);
  };

  const toggleMenu = (productId) => {
    setOpenMenuId(openMenuId === productId ? null : productId);
  };
  const handleAddProduct = async (e) => {
    e.preventDefault();
    setShopData(shopData);
    try {
      const response = await fetch(
        `${API_URL}/shop/add_product_page`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );
      const response_json = await response.json();
      const data = {
        categories: response_json,
        license_no: license_no,
      };
      if (response.status == 200) {
        navigate("/addProduct", { state: data });
      }
    } catch (error) {
      console.error("Error during create:", error);
    }
  };
  const handleUpdate = (product) => {
    navigate("/update", {
      state: { product: product, license_no: license_no },
    });
  };
  const handleDelete = async (product_id) => {
    try {
      const response = await fetch(`${API_URL}/shop_delete_product`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          product_id: product_id,
          shop_license: license_no,
        }),
      });

      if (response.status == 200) {
        message.success("Product deleted");
        setOpenMenuId(null);
        fetchProducts();
      } else {
        message.error(await response.text());
      }
    } catch (error) {
      console.error("Error during delete:", error);
    }
  };
  return (
    <>
      <Header />
      <div className="w-screen shop-profile-body">
        {/* Top section with image */}
        <div className="h-96 mb-8 shop-image w-full"></div>

        {/* Shop information section */}
        <div className="p-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold shop-name">{name}</h1>
            <p className="text-gray-600 mb-2">{address || "Shop Location"}</p>
            {/* Other shop information goes here */}
          </div>

          {/* Middle section */}
          <div className="flex">
            {/* Left side */}
            <div className="w-1/4 mr-4">
              <ul className="w-full page-navigation-links">
                <li className="mb-2 left-top-shop" onClick={handleItemClick}>
                  Items
                </li>
                <li className="mb-2 left-top-shop">About</li>
                <li className="mb-2 left-top-shop">Shop Policies</li>
              </ul>
              <ul className="w-full left-side-bar">
                <li className="left-sidebar-item" onClick={handleOrderClick}>
                  Orders
                </li>
                <li className="left-sidebar-item">Contact</li>
                <li className="left-sidebar-item">Report</li>
              </ul>
            </div>

            {/* Right side */}
            {orderClicked == false && (
              <div className="w-3/4 right-side">
                <div className="w-100 right-side-top">
                  {/* Search box */}
                  <input
                    type="text"
                    placeholder="Search product"
                    className="border border-gray-300 rounded-md p-2 mb-4 w-1/3"
                  />

                  {/* Sort dropdown */}
                  <div className=" w-full shop-custom-dropdown">
                    <h2 className="shop-product-heading">Featured items</h2>
                    <select className="border border-gray-300 rounded-md p-2 mb-4 shop-product-sort">
                      <option value="value1">Custom</option>
                      <option value="value2">Price: Low to High</option>
                      <option value="value3">Price: High to Low</option>
                      {/* Add sorting options here */}
                    </select>
                  </div>
                </div>

                {/* Products */}
                <div className="w-100">
                  <div className="grid grid-cols-3 gap-4">
                    {visibleProducts.map((product) => (
                      <div key={product.id} className="shop-product-card">
                        <div className="shop-product-image">
                          <img
                            src={imageUrl(product.image)}
                            alt=""
                            onClick={handleProductShow.bind(this, product)}
                          />
                        </div>
                        <div className="product-information-under-image">
                          <div className="product-information">
                            <p className="shop-product-name">
                              {truncateText(product.product_name, 25)}
                            </p>
                            <p className="shop-product-price">
                              {product.price}
                            </p>
                          </div>
                          {/* Add more product details here */}
                          <div className="three-dots-product">
                            <button
                              className="focus:outline-none"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <FaEllipsisV
                                className="text-gray-500"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleMenu(product.id); // Toggle menu visibility
                                }}
                              />
                            </button>
                          </div>
                          {/* Dropdown menu */}
                          {openMenuId === product.id && (
                            <div className="absolute bottom-16 hover-dots right-4 mt-2 border rounded shadow-md">
                              {/* Dropdown menu items */}
                              <button
                                className="first-update"
                                onClick={() => handleUpdate(product)}
                              >
                                Update
                              </button>
                              <button onClick={() => handleDelete(product.id)}>
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                    <div
                      className=" shop-product-card add-icon-container"
                      onClick={handleAddProduct}
                    >
                      <IoMdAddCircle className="add-icon" />
                    </div>
                  </div>
                  <div className="shop-buttons">
                    <button
                      onClick={handlePrevious}
                      disabled={pageStart === 0}
                      className="button-style"
                    >
                      Previous
                    </button>
                    <button
                      onClick={handleNext}
                      disabled={pageStart + 5 >= shopProducts.length}
                      className="button-style"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            )}

            {orderClicked == true && <Order />}
          </div>

          {/* About section */}
          <div className="mt-8">
            <h2 className="text-2xl font-bold mb-4">About</h2>
            <p className="mb-2">Shop description goes here...</p>
            {/* Social media links */}
            <div>{/* Social media icons */}</div>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default ShopProfile;
