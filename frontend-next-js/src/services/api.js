
import axios from "axios";

const api = axios.create({
  baseURL:
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:5000/api/v1",

  // Send HttpOnly cookies with API requests
  withCredentials: true,
});

// ==========================================
// REQUEST INTERCEPTOR
// ==========================================

api.interceptors.request.use(
  (config) => {
    // Set JSON content type only for non-FormData requests.
    if (
      typeof FormData === "undefined" ||
      !(config.data instanceof FormData)
    ) {
      config.headers.set("Content-Type", "application/json");
    } else {
      config.headers.delete("Content-Type");
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// ==========================================
// ENROLLMENT API DEBUG LOGGING
// ==========================================

api.interceptors.request.use((config) => {
  if (
    typeof window !== "undefined" &&
    config.url?.includes("/admin/enrollments/")
  ) {
    console.log("========== ENROLLMENT API REQUEST ==========");
    console.log("API BASE URL:", api.defaults.baseURL);
    console.log(
      "REQUEST URL:",
      `${config.baseURL || ""}${config.url}`
    );
    console.log("REQUEST METHOD:", config.method);
    console.log("REQUEST DATA:", config.data);
    console.log("=============================================");
  }

  return config;
});

// ==========================================
// RESPONSE INTERCEPTOR
// ==========================================

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      typeof window !== "undefined" &&
      error.config?.url?.includes("/admin/enrollments/")
    ) {
      console.error("========== ENROLLMENT API ERROR ==========");
      console.error("REQUEST URL:", error.config.url);
      console.error("STATUS CODE:", error.response?.status);
      console.error("ERROR RESPONSE:", error.response?.data);
      console.error("==========================================");
    }

    return Promise.reject(error);
  }
);

export default api;
