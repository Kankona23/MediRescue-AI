const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || "https://medirescue-ai.onrender.com"
).replace(/\\/+$/, "");

export default API_BASE;
