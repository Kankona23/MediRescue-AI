const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || "http://10.179.214.134:8000"
).replace(/\/+$/, "");

export default API_BASE;