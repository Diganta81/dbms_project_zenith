import { createContext, useContext, useEffect, useState } from "react";
import {
  SESSION_EXPIRED,
  apiGet,
  clearToken,
  getToken,
  saveToken,
} from "../config/api.js";

const DataContext = createContext();

export const DataProvider = ({ children }) => {
  const [category, setCategory] = useState([]);
  const [products, setProducts] = useState([]);
  const [clickedSubcategory, setClickedSubcategory] = useState("");
  const [subcategoryClicked, setSubcategoryClicked] = useState(false);
  const [subProducts, setsubProducts] = useState([]);
  const [showProduct, setShowProduct] = useState([]);
  const [customerData, setCustomerData] = useState({});
  const [shopData, setShopData] = useState({});
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isShopLoggedIn, setIsShopLoggedIn] = useState(false);
  const [adminName, setAdminName] = useState(""); // empty when no admin is logged in
  const [cartProducts, setCartProducts] = useState([]);
  const [clickedProduct, setClickedProduct] = useState({});
  const [searchText, setSearchText] = useState("");
  const [subcategories, setSubcategories] = useState({});
  const [categoryData, setCategoryData] = useState([]);
  const [showSubMenu, setShowSubMenu] = useState(false);
  const [shopLicense, setShopLicense] = useState("");
  const [orderData, setOrderData] = useState([]);
  const [detailsHtml, setDetailsHtml] = useState("");
  const [totalAmount, setTotalAmount] = useState(0);
  const [orderHistory, setOrderHistory] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [sessionChecked, setSessionChecked] = useState(!getToken());

  const showUser = (role, user) => {
    setIsLoggedIn(role === "customer");
    setCustomerData(role === "customer" ? [user] : {});
    setIsShopLoggedIn(role === "shop");
    setShopData(role === "shop" ? user : {});
    setAdminName(role === "admin" ? user.username : "");
  };

  // role is "customer", "shop" or "admin"
  const startSession = (role, { token, user }) => {
    saveToken(token);
    showUser(role, user);
  };

  const endSession = () => {
    clearToken();
    setIsLoggedIn(false);
    setCustomerData({});
    setIsShopLoggedIn(false);
    setShopData({});
    setAdminName("");
    setOrderHistory([]);
    setPaymentHistory([]);
    setOrderData([]);
  };

  // Stay logged in after a page refresh.
  useEffect(() => {
    window.addEventListener(SESSION_EXPIRED, endSession);
    const restoreSession = async () => {
      try {
        const response = await apiGet("/me");
        if (response.status === 200) {
          const { role, user } = await response.json();
          showUser(role, user);
        }
      } catch (error) {
        console.error("Error restoring the login:", error);
      } finally {
        setSessionChecked(true);
      }
    };
    if (getToken()) restoreSession();
    return () => window.removeEventListener(SESSION_EXPIRED, endSession);
  }, []);

  return (
    <DataContext.Provider
      value={{
        category,
        setCategory,
        products,
        setProducts,
        clickedSubcategory,
        setClickedSubcategory,
        showProduct,
        setShowProduct,
        subcategoryClicked,
        setSubcategoryClicked,
        customerData,
        setCustomerData,
        shopData,
        setShopData,
        adminName,
        isLoggedIn,
        setIsLoggedIn,
        cartProducts,
        setCartProducts,
        clickedProduct,
        setClickedProduct,
        searchText,
        setSearchText,
        isShopLoggedIn,
        setIsShopLoggedIn,
        subcategories,
        setSubcategories,
        categoryData,
        setCategoryData,
        showSubMenu,
        setShowSubMenu,
        subProducts,
        setsubProducts,
        shopLicense,
        setShopLicense,
        orderData,
        setOrderData,
        detailsHtml,
        setDetailsHtml,
        totalAmount,
        setTotalAmount,
        orderHistory,
        setOrderHistory,
        paymentHistory,
        setPaymentHistory,
        startSession,
        endSession,
      }}
    >
      {sessionChecked && children}
    </DataContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useData = () => {
  return useContext(DataContext);
};
