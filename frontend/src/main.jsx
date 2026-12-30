import { StyleProvider } from "@ant-design/cssinjs";
import "@fontsource-variable/figtree";
import { ConfigProvider } from "antd";
import React from "react";
import ReactDOM from "react-dom/client";
// The shared styles come first, so the styles of a page can adjust them.
import "./index.css";
import "./styles/theme.css";
import App from "./App.jsx";
import { antdTheme } from "./config/theme.js";

// hashPriority="high" keeps Tailwind's reset from hiding the antd buttons.
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <StyleProvider hashPriority="high">
      <ConfigProvider theme={antdTheme}>
        <App />
      </ConfigProvider>
    </StyleProvider>
  </React.StrictMode>,
);
