import { Navigate, Route, Routes } from "react-router-dom";
import AdminLayout from "./AdminLayout.jsx";
import AdminLogin from "./AdminLogin.jsx";
import Catalog from "./Catalog.jsx";
import Customers from "./Customers.jsx";
import Inventory from "./Inventory.jsx";
import Orders from "./Orders.jsx";
import Overview from "./Overview.jsx";
import ProductEditor from "./ProductEditor.jsx";
import Products from "./Products.jsx";

const AdminRoutes = () => (
  <Routes>
    <Route path="login" element={<AdminLogin />} />
    <Route element={<AdminLayout />}>
      <Route index element={<Overview />} />
      <Route path="orders" element={<Orders />} />
      <Route path="products" element={<Products />} />
      <Route path="products/new" element={<ProductEditor key="new" />} />
      <Route path="products/:id/:license" element={<ProductEditor />} />
      <Route path="catalog" element={<Catalog />} />
      <Route path="inventory" element={<Inventory />} />
      <Route path="customers" element={<Customers />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Route>
  </Routes>
);

export default AdminRoutes;
