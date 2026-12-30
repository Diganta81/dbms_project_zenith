import { Suspense, lazy } from "react";
import {
  Navigate,
  Route,
  BrowserRouter as Router,
  Routes,
} from "react-router-dom";
import AccountLayout from "./components/AccountLayout.jsx";
import AfterSignUp from "./components/afterSignup.jsx";
import AddProduct from "./components/add_product.jsx";
import Cart from "./components/cart.jsx";
import Compare from "./components/compare.jsx";
import CustomerProfile from "./components/customerProfile.jsx";
import { DataProvider, useData } from "./components/Datacontext.jsx";
import HomePage from "./components/home_page.jsx";
import Layout from "./components/Layout.jsx";
import Login from "./components/login.jsx";
import OrderHistory from "./components/order_history.jsx";
import Payment from "./components/payment.jsx";
import PaymentHistory from "./components/payment_history.jsx";
import ProductDetails from "./components/productDetails.jsx";
import ProductDisplay from "./components/productDisplay.jsx";
import ShopSignUp from "./components/shopSignup.jsx";
import ShopProfile from "./components/shop_profile.jsx";
import Update from "./components/update_product.jsx";
import UserSignUp from "./components/userSignup.jsx";

// Loaded only when someone opens the dashboard.
const AdminRoutes = lazy(() => import("./admin/AdminRoutes.jsx"));

const RequireCustomer = ({ children }) => {
  const { isLoggedIn } = useData();
  return isLoggedIn ? children : <Navigate to="/login" replace />;
};
const RequireShop = ({ children }) => {
  const { isShopLoggedIn } = useData();
  return isShopLoggedIn ? children : <Navigate to="/login?as=shop" replace />;
};

const customer = (page) => <RequireCustomer>{page}</RequireCustomer>;
const shop = (page) => <RequireShop>{page}</RequireShop>;

const App = () => (
  <Router>
    <DataProvider>
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense>
              <AdminRoutes />
            </Suspense>
          }
        />
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/searchbar" element={<ProductDisplay />} />
          <Route path="/deals" element={<ProductDisplay deals />} />
          <Route path="/productDetails" element={<ProductDetails />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/payment" element={customer(<Payment />)} />

          <Route path="/login" element={<Login />} />
          <Route
            path="/shopLogin"
            element={<Navigate to="/login?as=shop" replace />}
          />
          <Route path="/userSignup" element={<UserSignUp />} />
          <Route path="/shopSignup" element={<ShopSignUp />} />
          <Route path="/afterSignup" element={<AfterSignUp />} />

          <Route element={customer(<AccountLayout />)}>
            <Route path="/customerProfile" element={<CustomerProfile />} />
            <Route path="/orderHistory" element={<OrderHistory />} />
            <Route path="/paymentHistory" element={<PaymentHistory />} />
          </Route>

          <Route path="/shopProfile" element={shop(<ShopProfile />)} />
          <Route path="/addProduct" element={shop(<AddProduct />)} />
          <Route path="/update" element={shop(<Update />)} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </DataProvider>
  </Router>
);

export default App;
