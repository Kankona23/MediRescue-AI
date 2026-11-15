
import React, { useEffect, useRef, useState } from "react";

import Login from "./auth/Login";
import Register from "./auth/Register";

import HospitalDashboard from "./HospitalDashboard";
import AdminDashboard from "./AdminDashboard";
import AmbulanceDashboard from "./AmbulanceDashboard";
import EmergencyContacts from "./components/EmergencyContacts";

import "./App.css";

// const API_BASE = "https://cancel-colored-classification-fair.trycloudflare.com";
import API_BASE from "./config";

function App() {
  // ============================================================
  // AUTHENTICATION
  // ============================================================

  
const [authMode, setAuthMode] = useState("login");

const [user, setUser] = useState(() => {
  try {
    const savedUser = localStorage.getItem("medirescue_user");
    return savedUser ? JSON.parse(savedUser) : null;
  } catch (error) {
    console.error("Failed to restore saved user:", error);
    localStorage.removeItem("medirescue_user");
    return null;
  }
});

const [token, setToken] = useState(() => {
  return localStorage.getItem("medirescue_token") || "";
});

  // ============================================================
  // DASHBOARD
  // ============================================================

  const [activeDashboard, setActiveDashboard] = useState("USER");

  // ============================================================
  // EMERGENCY
  // ============================================================

  const [description, setDescription] = useState("");

  // ============================================================
  // REAL-TIME GPS LOCATION
  // ============================================================

  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  const [gpsStatus, setGpsStatus] = useState(
    "Requesting GPS location..."
  );
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [gpsError, setGpsError] = useState("");

  const locationWatchRef = useRef(null);

  const [analysis, setAnalysis] = useState(null);
  const [emergency, setEmergency] = useState(null);
  const [liveStatus, setLiveStatus] = useState(null);

  const [emergencyIdInput, setEmergencyIdInput] = useState("");

  const [loading, setLoading] = useState(false);
  const [findingEmergency, setFindingEmergency] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const statusIntervalRef = useRef(null);

  // ============================================================
  // AMBULANCE TRACKING
  // ============================================================

  const [ambulanceTracking, setAmbulanceTracking] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [ambulanceError, setAmbulanceError] = useState("");

  const trackingIntervalRef = useRef(null);

  // ============================================================
  // RESTORE SAVED EMERGENCY
  // ============================================================

  useEffect(() => {
    const savedEmergency = localStorage.getItem("medirescue_emergency");

    if (savedEmergency) {
      try {
        const parsed = JSON.parse(savedEmergency);

        setEmergency(parsed);

        if (parsed?.id) {
          setEmergencyIdInput(parsed.id);
        }

        if (parsed?.ai_analysis) {
          setAnalysis(parsed.ai_analysis);
        }
      } catch {
        localStorage.removeItem("medirescue_emergency");
      }
    }
  }, []);

  // ============================================================
  // REAL-TIME GPS LOCATION
  // ============================================================

  useEffect(() => {
    if (!navigator.geolocation) {
      setGpsStatus("GPS not supported");
      setGpsError(
        "Your browser does not support GPS location."
      );
      return;
    }

    setGpsStatus("Requesting GPS permission...");
    setGpsError("");

    locationWatchRef.current =
      navigator.geolocation.watchPosition(
        (position) => {
          const { latitude, longitude, accuracy } =
            position.coords;

          setLatitude(latitude.toString());
          setLongitude(longitude.toString());

          setGpsAccuracy(accuracy);
          setGpsStatus("GPS location active");
          setGpsError("");
        },
        (error) => {
          console.error("GPS error:", error);

          setGpsStatus("GPS unavailable");

          if (error.code === 1) {
            setGpsError(
              "Location permission was denied. Please allow location access."
            );
          } else if (error.code === 2) {
            setGpsError(
              "Unable to determine your current location."
            );
          } else if (error.code === 3) {
            setGpsError(
              "GPS request timed out. Trying again..."
            );
          } else {
            setGpsError(
              "Unable to access your current location."
            );
          }
        },
        {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 15000,
        }
      );

    return () => {
      if (locationWatchRef.current !== null) {
        navigator.geolocation.clearWatch(
          locationWatchRef.current
        );
      }
    };
  }, []);

  // ============================================================
  // AUTH HANDLERS
  // ============================================================

  const handleLogin = (data) => {
    if (!data) {
      return;
    }

    const receivedToken = data.access_token || data.token || "";
    const receivedUser = data.user || null;

    if (receivedToken) {
      setToken(receivedToken);
      localStorage.setItem("medirescue_token", receivedToken);
    }

    if (receivedUser) {
      setUser(receivedUser);
      localStorage.setItem(
        "medirescue_user",
        JSON.stringify(receivedUser)
      );
    }

    setError("");
    setSuccessMessage("Login successful.");
  };

  const handleRegister = (data) => {
    if (!data) {
      return;
    }

    setError("");
    setSuccessMessage(
      "Registration successful. Please login with your new account."
    );

    setAuthMode("login");
  };

  const logout = () => {
    localStorage.removeItem("medirescue_token");
    localStorage.removeItem("medirescue_user");

    setToken("");
    setUser(null);

    setActiveDashboard("USER");
    setEmergency(null);
    setAnalysis(null);
    setLiveStatus(null);

    stopStatusPolling();
    stopTracking();
  };

  // ============================================================
  // ANALYZE EMERGENCY
  // ============================================================

  const analyzeEmergency = async () => {
    if (!description.trim()) {
      setError("Please describe the emergency first.");
      return;
    }

    if (!latitude || !longitude) {
      setError(
        "Waiting for your GPS location. Please allow location access and try again."
      );
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccessMessage("");

      const response = await fetch(`${API_BASE}/emergency/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          description: description.trim(),
          latitude: Number(latitude),
          longitude: Number(longitude),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || data.message || "Emergency analysis failed."
        );
      }

      const rawAnalysis = data.analysis || data.ai_analysis || {};

      const formattedAnalysis = {
        emergency_type:
          data.emergency_type ||
          rawAnalysis.emergency_type ||
          rawAnalysis.type ||
          "GENERAL",

        severity:
          data.severity ||
          rawAnalysis.severity ||
          "MEDIUM",

        ai_summary:
          rawAnalysis.ai_summary ||
          rawAnalysis.summary ||
          "Emergency information analyzed.",

        immediate_action:
          rawAnalysis.immediate_action ||
          rawAnalysis.recommendation ||
          rawAnalysis.ai_recommendation ||
          "Seek appropriate emergency medical assistance.",

        safety_guidance:
          rawAnalysis.safety_guidance ||
          [],

        required_capabilities:
          data.required_capabilities ||
          rawAnalysis.required_capabilities ||
          [],

        rag:
          rawAnalysis.rag || {
            enabled: false,
            success: false,
            source: null,
            retrieved_sections: 0,
          },

        disclaimer:
          rawAnalysis.disclaimer ||
          "This AI output is emergency safety guidance and is not a medical diagnosis.",
      };

      setAnalysis(formattedAnalysis);
      setSuccessMessage("AI emergency analysis completed.");
    } catch (err) {
      setError(err.message || "Unable to analyze emergency.");
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // CREATE SOS
  // ============================================================

  const createSOS = async (quickEmergency = false) => {
    const emergencyDescription = description.trim() ||
      (quickEmergency
        ? "URGENT SOS: Patient is unable to describe the emergency. Treat as high priority and request immediate medical assistance."
        : "");

    if (!emergencyDescription) {
      setError("Please describe the emergency before sending SOS.");
      return;
    }

    if (!latitude || !longitude) {
      setError(
        "Waiting for your GPS location. Please allow location access before sending SOS."
      );
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccessMessage("");

      const response = await fetch(`${API_BASE}/emergency/sos`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({
          description: emergencyDescription,
          latitude: Number(latitude),
          longitude: Number(longitude),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || data.message || "Unable to create SOS."
        );
      }

      const createdEmergency = data.emergency || null;

      setEmergency({
        ...(createdEmergency || {}),
        id: data.emergency_id || createdEmergency?.id,
        best_hospital: data.best_hospital || null,
        ranked_hospitals: data.ranked_hospitals || [],
        ai_analysis: data.ai_analysis || data.analysis || null,
      });

      setEmergencyIdInput(
        data.emergency_id || createdEmergency?.id || ""
      );

      localStorage.setItem(
        "medirescue_emergency",
        JSON.stringify({
          ...(createdEmergency || {}),
          id: data.emergency_id || createdEmergency?.id,
          best_hospital: data.best_hospital || null,
          ranked_hospitals: data.ranked_hospitals || [],
          ai_analysis: data.ai_analysis || data.analysis || null,
        })
      );

      const rawAnalysis = data.ai_analysis || data.analysis || {};

      setAnalysis({
        emergency_type:
          data.emergency_type ||
          createdEmergency?.emergency_type ||
          rawAnalysis.emergency_type ||
          rawAnalysis.type ||
          "GENERAL",

        severity:
          data.severity ||
          createdEmergency?.severity ||
          rawAnalysis.severity ||
          "MEDIUM",

        ai_summary:
          rawAnalysis.ai_summary ||
          rawAnalysis.summary ||
          "Emergency analyzed successfully.",

        immediate_action:
          rawAnalysis.immediate_action ||
          rawAnalysis.recommendation ||
          rawAnalysis.ai_recommendation ||
          "Seek emergency medical assistance.",

        safety_guidance:
          rawAnalysis.safety_guidance ||
          [],

        required_capabilities:
          data.required_capabilities ||
          rawAnalysis.required_capabilities ||
          [],

        rag:
          rawAnalysis.rag || {
            enabled: false,
            success: false,
            source: null,
            retrieved_sections: 0,
          },

        disclaimer:
          rawAnalysis.disclaimer ||
          "This AI output is emergency safety guidance and is not a medical diagnosis.",
      });

      setLiveStatus({
        status:
          data.status ||
          createdEmergency?.status ||
          "SEARCHING",

        emergency_type:
          data.emergency_type ||
          createdEmergency?.emergency_type,

        severity:
          data.severity ||
          createdEmergency?.severity,

        assigned_hospital_id:
          data.assigned_hospital_id ||
          createdEmergency?.assigned_hospital_id ||
          null,

        assigned_ambulance_id:
          data.assigned_ambulance_id ||
          createdEmergency?.assigned_ambulance_id ||
          null,
      });

      setSuccessMessage(
        "SOS created successfully. Demo hospital matching started."
      );

      startStatusPolling(
        data.emergency_id || createdEmergency?.id
      );
    } catch (err) {
      setError(err.message || "Unable to create emergency.");
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // STATUS POLLING
  // ============================================================

  const stopStatusPolling = () => {
    if (statusIntervalRef.current) {
      clearInterval(statusIntervalRef.current);
      statusIntervalRef.current = null;
    }
  };

  const fetchEmergencyStatus = async (id) => {
    if (!id) {
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE}/emergency/${id}/status`
      );

      if (!response.ok) {
        return;
      }

      const data = await response.json();

      setLiveStatus(data);

      if (data.emergency) {
        setEmergency((previous) => ({
          ...(previous || {}),
          ...data.emergency,
        }));
      }

      if (data.ai || data.ai_analysis) {
        setAnalysis(
          data.ai ||
            data.ai_analysis ||
            null
        );
      }
    } catch {
      // Keep existing UI state if polling temporarily fails.
    }
  };

  const startStatusPolling = (id) => {
    stopStatusPolling();

    if (!id) {
      return;
    }

    fetchEmergencyStatus(id);

    statusIntervalRef.current = setInterval(() => {
      fetchEmergencyStatus(id);
    }, 5000);
  };

  // ============================================================
  // TIMELINE
  // ============================================================

  const [timeline, setTimeline] = useState([]);

  const fetchTimeline = async (id) => {
    if (!id) {
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE}/emergency/${id}/timeline`
      );

      if (!response.ok) {
        return;
      }

      const data = await response.json();

      setTimeline(data.timeline || []);
    } catch {
      // Ignore temporary polling errors.
    }
  };

  useEffect(() => {
    const id = emergency?.id;

    if (!id) {
      setTimeline([]);
      return;
    }

    fetchTimeline(id);

    const interval = setInterval(() => {
      fetchTimeline(id);
    }, 5000);

    return () => clearInterval(interval);
  }, [emergency?.id]);

  // ============================================================
  // AMBULANCE TRACKING
  // ============================================================

  const stopTracking = () => {
    if (trackingIntervalRef.current) {
      clearInterval(trackingIntervalRef.current);
      trackingIntervalRef.current = null;
    }
  };

  const fetchAmbulanceTracking = async (
    ambulanceId,
    emergencyId
  ) => {
    if (!ambulanceId || !emergencyId) {
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE}/ambulance/tracking/${ambulanceId}/${emergencyId}`
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        throw new Error(
          data.detail ||
            data.message ||
            "Unable to get ambulance tracking."
        );
      }

      const data = await response.json();

      setAmbulanceTracking(data);
      setAmbulanceError("");
    } catch (err) {
      setAmbulanceError(err.message || "Tracking unavailable.");
    }
  };

  const startTracking = (
    ambulanceId,
    emergencyId
  ) => {
    stopTracking();

    if (!ambulanceId || !emergencyId) {
      return;
    }

    setTrackingLoading(true);

    fetchAmbulanceTracking(
      ambulanceId,
      emergencyId
    ).finally(() => {
      setTrackingLoading(false);
    });

    trackingIntervalRef.current = setInterval(() => {
      fetchAmbulanceTracking(
        ambulanceId,
        emergencyId
      );
    }, 5000);
  };

  useEffect(() => {
    const ambulanceId =
      liveStatus?.assigned_ambulance_id ||
      emergency?.assigned_ambulance_id;

    const emergencyId =
      emergency?.id ||
      emergencyIdInput;

    if (ambulanceId && emergencyId) {
      startTracking(
        ambulanceId,
        emergencyId
      );
    } else {
      stopTracking();
      setAmbulanceTracking(null);
    }

    return () => {
      stopTracking();
    };
  }, [
    liveStatus?.assigned_ambulance_id,
    emergency?.assigned_ambulance_id,
    emergency?.id,
  ]);

  // ============================================================
  // FIND EXISTING EMERGENCY
  // ============================================================

  const findEmergency = async () => {
    const id = emergencyIdInput.trim();

    if (!id) {
      setError("Please enter an emergency ID.");
      return;
    }

    try {
      setFindingEmergency(true);
      setError("");
      setSuccessMessage("");

      const statusResponse = await fetch(
        `${API_BASE}/emergency/${id}/status`
      );

      if (!statusResponse.ok) {
        const data = await statusResponse.json().catch(() => ({}));

        throw new Error(
          data.detail ||
            data.message ||
            "Emergency not found."
        );
      }

      const statusData = await statusResponse.json();

      setLiveStatus(statusData);

      if (statusData.emergency) {
        setEmergency((previous) => ({
          ...(previous || {}),
          ...statusData.emergency,
          id,
        }));
      } else {
        setEmergency((previous) => ({
          ...(previous || {}),
          id,
          status: statusData.status,
          emergency_type: statusData.emergency_type,
          severity: statusData.severity,
          assigned_hospital_id:
            statusData.assigned_hospital_id,
          assigned_ambulance_id:
            statusData.assigned_ambulance_id,
        }));
      }

      await fetchTimeline(id);

      startStatusPolling(id);

      setSuccessMessage(
        "Existing emergency loaded successfully."
      );
    } catch (err) {
      setError(
        err.message ||
          "Unable to find emergency."
      );
    } finally {
      setFindingEmergency(false);
    }
  };

  // ============================================================
  // START NEW EMERGENCY
  // ============================================================

  const startNewEmergency = () => {
    stopStatusPolling();
    stopTracking();

    localStorage.removeItem(
      "medirescue_emergency"
    );

    setDescription("");
    setAnalysis(null);
    setEmergency(null);
    setLiveStatus(null);
    setTimeline([]);
    setAmbulanceTracking(null);
    setEmergencyIdInput("");

    setError("");
    setSuccessMessage(
      "Ready for a new emergency."
    );

    setActiveDashboard("USER");
  };

  // ============================================================
  // CLEANUP
  // ============================================================

  useEffect(() => {
    return () => {
      stopStatusPolling();
      stopTracking();
    };
  }, []);

  // ============================================================
  // AUTH SCREEN
  // ============================================================

  if (!user) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#f3f7fb",
        }}
      >
        {authMode === "login" ? (
          <Login
            onLogin={handleLogin}
            onSwitchToRegister={() =>
              setAuthMode("register")
            }
          />
        ) : (
          <Register
            onRegister={handleRegister}
            onSwitchToLogin={() =>
              setAuthMode("login")
            }
          />
        )}
      </div>
    );
  }

  // ============================================================
  // DASHBOARD RENDER
  // ============================================================

  const renderDashboard = () => {
    if (activeDashboard === "HOSPITAL") {
      return <HospitalDashboard />;
    }

    if (activeDashboard === "AMBULANCE") {
      return <AmbulanceDashboard />;
    }

    if (activeDashboard === "ADMIN") {
      return <AdminDashboard />;
    }

    if (activeDashboard === "CONTACTS") {
      return <EmergencyContacts />;
    }

    return (
      <div
        style={{
          maxWidth: "1100px",
          margin: "0 auto",
          padding: "24px",
        }}
      >
        {/* ======================================================
            USER HEADER
        ====================================================== */}

        <div
          style={{
            background: "white",
            borderRadius: "16px",
            padding: "24px",
            marginBottom: "20px",
            boxShadow:
              "0 4px 18px rgba(0,0,0,0.07)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "15px",
              flexWrap: "wrap",
            }}
          >
            <div>
              <h1
                style={{
                  margin: 0,
                  color: "#111827",
                }}
              >
                🚑 MediRescue AI
              </h1>

              <p
                style={{
                  marginBottom: 0,
                  color: "#6b7280",
                }}
              >
                Welcome,{" "}
                <strong>
                  {user.full_name ||
                    user.name ||
                    "User"}
                </strong>
              </p>
            </div>

            <div
              style={{
                display: "flex",
                gap: "10px",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  background: "#fff3cd",
                  color: "#856404",
                  padding: "7px 12px",
                  borderRadius: "20px",
                  fontWeight: "bold",
                  fontSize: "13px",
                }}
              >
                DEMO MODE
              </span>

              <button
                onClick={logout}
                style={{
                  border: "none",
                  background: "#ef4444",
                  color: "white",
                  padding: "9px 15px",
                  borderRadius: "8px",
                  fontWeight: "bold",
                  cursor: "pointer",
                }}
              >
                Logout
              </button>
            </div>
          </div>
        </div>

        {/* ======================================================
            ERROR
        ====================================================== */}

        {error && (
          <div
            style={{
              background: "#fee2e2",
              border: "1px solid #fca5a5",
              color: "#991b1b",
              padding: "14px",
              borderRadius: "10px",
              marginBottom: "16px",
            }}
          >
            ❌ {error}
          </div>
        )}

        {/* ======================================================
            SUCCESS
        ====================================================== */}

        {successMessage && (
          <div
            style={{
              background: "#dcfce7",
              border: "1px solid #86efac",
              color: "#166534",
              padding: "14px",
              borderRadius: "10px",
              marginBottom: "16px",
            }}
          >
            ✅ {successMessage}
          </div>
        )}

        {/* ======================================================
            EMERGENCY INPUT
        ====================================================== */}

        <div
          style={{
            background: "white",
            borderRadius: "16px",
            padding: "24px",
            boxShadow:
              "0 4px 18px rgba(0,0,0,0.07)",
            marginBottom: "20px",
          }}
        >
          <h2
            style={{
              marginTop: 0,
              color: "#111827",
            }}
          >
            🚨 Emergency Assistance
          </h2>

          <p
            style={{
              color: "#6b7280",
              lineHeight: "1.6",
            }}
          >
            Describe the emergency. MediRescue AI
            will analyze the situation, retrieve
            relevant emergency safety guidance,
            and recommend suitable hospitals.
          </p>

          <textarea
            value={description}
            onChange={(e) =>
              setDescription(e.target.value)
            }
            placeholder="Example: Severe chest pain and difficulty breathing..."
            rows={5}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "14px",
              border: "1px solid #d1d5db",
              borderRadius: "10px",
              fontSize: "15px",
              resize: "vertical",
            }}
          />

          {/* ==================================================
              REAL-TIME GPS LOCATION
          ================================================== */}

          <div
            style={{
              marginTop: "15px",
              padding: "16px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
            }}
          >
            <div
              style={{
                fontWeight: "bold",
                marginBottom: "8px",
              }}
            >
              📍 Patient's Current Location
            </div>

            <div
              style={{
                color:
                  gpsStatus === "GPS location active"
                    ? "#166534"
                    : "#92400e",
                fontWeight: "600",
                marginBottom: "8px",
              }}
            >
              {gpsStatus}
            </div>

            {latitude && longitude ? (
              <>
                <div
                  style={{
                    fontSize: "14px",
                    color: "#374151",
                  }}
                >
                  Latitude: {Number(latitude).toFixed(6)}
                </div>

                <div
                  style={{
                    fontSize: "14px",
                    color: "#374151",
                  }}
                >
                  Longitude: {Number(longitude).toFixed(6)}
                </div>

                {gpsAccuracy !== null && (
                  <div
                    style={{
                      fontSize: "13px",
                      color: "#6b7280",
                      marginTop: "5px",
                    }}
                  >
                    Accuracy: approximately{" "}
                    {Math.round(gpsAccuracy)} metres
                  </div>
                )}
              </>
            ) : (
              <div
                style={{
                  color: "#92400e",
                  fontSize: "14px",
                }}
              >
                Waiting for your phone's GPS location...
              </div>
            )}

            {gpsError && (
              <div
                style={{
                  marginTop: "8px",
                  color: "#b91c1c",
                  fontSize: "14px",
                }}
              >
                ⚠️ {gpsError}
              </div>
            )}
          </div>

          {/* QUICK EMERGENCY BUTTON */}
          <button
            type="button"
            onClick={() => {
              const confirmed = window.confirm(
                "Send an urgent emergency request? Use this only when immediate help is needed."
              );
              if (confirmed) {
                createSOS(true);
              }
            }}
            disabled={loading}
            style={{
              width: "100%",
              marginTop: "20px",
              padding: "22px 16px",
              border: "3px solid #991b1b",
              borderRadius: "14px",
              background: loading ? "#9ca3af" : "#dc2626",
              color: "#ffffff",
              fontSize: "22px",
              fontWeight: "800",
              cursor: loading ? "not-allowed" : "pointer",
              boxShadow: "0 5px 14px rgba(220, 38, 38, 0.3)",
            }}
          >
            🚨 SOS — CAN'T DESCRIBE EMERGENCY
            <div
              style={{
                marginTop: "6px",
                fontSize: "14px",
                fontWeight: "500",
              }}
            >
              Request urgent medical assistance
            </div>
          </button>

          {/* BUTTONS */}

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "12px",
              marginTop: "20px",
            }}
          >
            <button
              onClick={analyzeEmergency}
              disabled={loading}
              style={blueButton}
            >
              🧠{" "}
              {loading
                ? "Analyzing..."
                : "Analyze Emergency"}
            </button>

            <button
              onClick={createSOS}
              disabled={loading}
              style={redButton}
            >
              🚨{" "}
              {loading
                ? "Processing..."
                : "SEND SOS"}
            </button>

            <button
              onClick={startNewEmergency}
              style={grayButton}
            >
              🔄 New Emergency
            </button>
          </div>
        </div>

        {/* ======================================================
            FIND EXISTING EMERGENCY
        ====================================================== */}

        <div
          style={{
            background: "white",
            borderRadius: "16px",
            padding: "20px",
            boxShadow:
              "0 4px 18px rgba(0,0,0,0.07)",
            marginBottom: "20px",
          }}
        >
          <h3 style={{ marginTop: 0 }}>
            🔎 Find Existing Emergency
          </h3>

          <div
            style={{
              display: "flex",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            <input
              value={emergencyIdInput}
              onChange={(e) =>
                setEmergencyIdInput(e.target.value)
              }
              placeholder="Enter emergency ID"
              style={{
                ...inputStyle,
                flex: 1,
                minWidth: "250px",
              }}
            />

            <button
              onClick={findEmergency}
              disabled={findingEmergency}
              style={blueButton}
            >
              🔎{" "}
              {findingEmergency
                ? "Finding..."
                : "Find Emergency"}
            </button>
          </div>
        </div>

        {/* ======================================================
            AI ANALYSIS
        ====================================================== */}

        {analysis && (
          <AIAnalysisPanel
            analysis={analysis}
          />
        )}

        {/* ======================================================
            LIVE STATUS
        ====================================================== */}

        {(emergency || liveStatus) && (
          <LiveStatusPanel
            emergency={emergency}
            liveStatus={liveStatus}
          />
        )}

        {/* ======================================================
            RECOMMENDED HOSPITAL
        ====================================================== */}

        {emergency?.best_hospital && (
          <HospitalRecommendation
            hospital={emergency.best_hospital}
          />
        )}

        {/* ======================================================
            AMBULANCE TRACKING
        ====================================================== */}

        {(ambulanceTracking ||
          liveStatus?.assigned_ambulance_id ||
          emergency?.assigned_ambulance_id) && (
          <AmbulanceTrackingPanel
            tracking={ambulanceTracking}
            loading={trackingLoading}
            error={ambulanceError}
          />
        )}

        {/* ======================================================
            TIMELINE
        ====================================================== */}

        {timeline.length > 0 && (
          <TimelinePanel
            timeline={timeline}
          />
        )}

        {/* ======================================================
            DEMO NOTICE
        ====================================================== */}

        <div
          style={{
            marginTop: "20px",
            background: "#f8fafc",
            borderRadius: "12px",
            padding: "18px",
            color: "#64748b",
            lineHeight: "1.6",
            textAlign: "center",
          }}
        >
          MediRescue AI is currently running in
          demonstration mode. No real emergency
          dispatch or real family notification is
          performed.
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f3f7fb",
      }}
    >
      {/* Persistent navigation: stays visible on every dashboard */}
      <div
        style={{
          maxWidth: "1100px",
          margin: "0 auto",
          padding: "16px 24px 0",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            marginBottom: "20px",
          }}
        >
          <button
            type="button"
            onClick={() => setActiveDashboard("USER")}
            style={navButton(activeDashboard === "USER")}
          >
            🏠 Emergency
          </button>
          <button
            type="button"
            onClick={() => setActiveDashboard("CONTACTS")}
            style={navButton(activeDashboard === "CONTACTS")}
          >
            👨‍👩‍👧 Emergency Contacts
          </button>
          <button
            type="button"
            onClick={() => setActiveDashboard("HOSPITAL")}
            style={navButton(activeDashboard === "HOSPITAL")}
          >
            🏥 Hospital
          </button>
          <button
            type="button"
            onClick={() => setActiveDashboard("AMBULANCE")}
            style={navButton(activeDashboard === "AMBULANCE")}
          >
            🚑 Ambulance
          </button>
          <button
            type="button"
            onClick={() => setActiveDashboard("ADMIN")}
            style={navButton(activeDashboard === "ADMIN")}
          >
            ⚙️ Admin
          </button>
        </div>
      </div>

      {renderDashboard()}
    </div>
  );
}

// ============================================================
// AI ANALYSIS PANEL
// ============================================================

function AIAnalysisPanel({ analysis }) {
  const safetyGuidance = Array.isArray(
    analysis?.safety_guidance
  )
    ? analysis.safety_guidance
    : analysis?.safety_guidance
      ? [analysis.safety_guidance]
      : [];

  const capabilities =
    analysis?.required_capabilities || [];

  const rag = analysis?.rag || {};

  return (
    <div
      style={{
        background: "white",
        borderRadius: "16px",
        padding: "24px",
        marginBottom: "20px",
        boxShadow:
          "0 4px 18px rgba(0,0,0,0.07)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "10px",
          flexWrap: "wrap",
        }}
      >
        <h2 style={{ marginTop: 0 }}>
          🧠 AI Emergency Analysis
        </h2>

        <span
          style={{
            background: rag.enabled
              ? "#dcfce7"
              : "#f3f4f6",
            color: rag.enabled
              ? "#166534"
              : "#4b5563",
            padding: "7px 12px",
            borderRadius: "20px",
            fontWeight: "bold",
            fontSize: "13px",
          }}
        >
          {rag.enabled
            ? "📚 RAG ENABLED"
            : "RAG DISABLED"}
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "12px",
          marginBottom: "18px",
        }}
      >
        <InfoCard
          title="Emergency Type"
          value={
            analysis?.emergency_type ||
            "GENERAL"
          }
        />

        <InfoCard
          title="Severity"
          value={
            analysis?.severity ||
            "MEDIUM"
          }
        />
      </div>

      {capabilities.length > 0 && (
        <div
          style={{
            background: "#eff6ff",
            padding: "15px",
            borderRadius: "10px",
            marginBottom: "15px",
          }}
        >
          <strong>
            Required Hospital Capabilities
          </strong>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "8px",
              marginTop: "10px",
            }}
          >
            {capabilities.map(
              (capability, index) => (
                <span
                  key={index}
                  style={{
                    background: "#dbeafe",
                    color: "#1e40af",
                    padding: "6px 10px",
                    borderRadius: "15px",
                    fontSize: "13px",
                  }}
                >
                  {capability}
                </span>
              )
            )}
          </div>
        </div>
      )}

      <section
        style={{
          background: "#f8fafc",
          padding: "16px",
          borderRadius: "10px",
          marginBottom: "14px",
        }}
      >
        <h3 style={{ marginTop: 0 }}>
          📋 AI Summary
        </h3>

        <p
          style={{
            marginBottom: 0,
            lineHeight: "1.6",
          }}
        >
          {analysis?.ai_summary ||
            "No summary available."}
        </p>
      </section>

      <section
        style={{
          background: "#fff7ed",
          padding: "16px",
          borderRadius: "10px",
          marginBottom: "14px",
        }}
      >
        <h3 style={{ marginTop: 0 }}>
          🚨 Immediate Action
        </h3>

        <p
          style={{
            marginBottom: 0,
            lineHeight: "1.6",
          }}
        >
          {analysis?.immediate_action ||
            "Seek appropriate emergency medical assistance."}
        </p>
      </section>

      <section
        style={{
          background: "#f0fdf4",
          padding: "16px",
          borderRadius: "10px",
          marginBottom: "14px",
        }}
      >
        <h3 style={{ marginTop: 0 }}>
          🛡️ AI Safety Guidance — While You Wait
        </h3>

        {safetyGuidance.length > 0 ? (
          <ul
            style={{
              lineHeight: "1.7",
              marginBottom: 0,
            }}
          >
            {safetyGuidance.map(
              (item, index) => (
                <li key={index}>
                  {item}
                </li>
              )
            )}
          </ul>
        ) : (
          <p>
            Follow professional emergency
            instructions and seek medical care.
          </p>
        )}
      </section>

      <section
        style={{
          background: "#faf5ff",
          padding: "16px",
          borderRadius: "10px",
          marginBottom: "14px",
        }}
      >
        <h3 style={{ marginTop: 0 }}>
          📚 RAG Knowledge Retrieval
        </h3>

        <p>
          <strong>Status:</strong>{" "}
          {rag.success
            ? "Successful"
            : "Not available"}
        </p>

        <p>
          <strong>Retrieved Sections:</strong>{" "}
          {rag.retrieved_sections ?? 0}
        </p>

        <p>
          <strong>Source:</strong>{" "}
          {rag.source ||
            "MediRescue Emergency Knowledge Base"}
        </p>
      </section>

      <div
        style={{
          background: "#fef2f2",
          color: "#991b1b",
          padding: "13px",
          borderRadius: "8px",
          fontSize: "13px",
          lineHeight: "1.5",
        }}
      >
        ⚠️{" "}
        {analysis?.disclaimer ||
          "This AI output is emergency safety guidance and is not a medical diagnosis."}
      </div>
    </div>
  );
}

// ============================================================
// LIVE STATUS
// ============================================================

function LiveStatusPanel({
  emergency,
  liveStatus,
}) {
  const status =
    liveStatus?.status ||
    emergency?.status ||
    "UNKNOWN";

  const type =
    liveStatus?.emergency_type ||
    emergency?.emergency_type ||
    emergency?.type ||
    "GENERAL";

  const severity =
    liveStatus?.severity ||
    emergency?.severity ||
    "MEDIUM";

  return (
    <div
      style={{
        background: "white",
        borderRadius: "16px",
        padding: "24px",
        marginBottom: "20px",
        boxShadow:
          "0 4px 18px rgba(0,0,0,0.07)",
      }}
    >
      <h2 style={{ marginTop: 0 }}>
        📡 Live Emergency Status
      </h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "12px",
        }}
      >
        <InfoCard
          title="Status"
          value={status}
        />

        <InfoCard
          title="Emergency Type"
          value={type}
        />

        <InfoCard
          title="Severity"
          value={severity}
        />

        <InfoCard
          title="Emergency ID"
          value={
            emergency?.id ||
            "Not available"
          }
        />
      </div>
    </div>
  );
}

// ============================================================
// HOSPITAL RECOMMENDATION
// ============================================================

function HospitalRecommendation({
  hospital,
}) {
  const name =
    hospital?.hospital_name ||
    hospital?.name ||
    "Recommended Hospital";

  const eta =
    hospital?.estimated_eta_minutes ??
    hospital?.eta_minutes;

  return (
    <div
      style={{
        background: "white",
        borderRadius: "16px",
        padding: "24px",
        marginBottom: "20px",
        boxShadow:
          "0 4px 18px rgba(0,0,0,0.07)",
      }}
    >
      <h2 style={{ marginTop: 0 }}>
        🏥 Recommended Hospital
      </h2>

      <div
        style={{
          background: "#eff6ff",
          padding: "18px",
          borderRadius: "12px",
        }}
      >
        <h3
          style={{
            marginTop: 0,
            color: "#1e3a8a",
          }}
        >
          {name}
        </h3>

        {hospital?.address && (
          <p>
            📍 <strong>Address:</strong>{" "}
            {hospital.address}
          </p>
        )}

        {hospital?.phone && (
          <p>
            📞 <strong>Phone:</strong>{" "}
            {hospital.phone}
          </p>
        )}

        {hospital?.rating !== undefined && (
          <p>
            ⭐ <strong>Rating:</strong>{" "}
            {hospital.rating}
          </p>
        )}

        {eta !== undefined &&
          eta !== null && (
            <p>
              ⏱️ <strong>Demo ETA:</strong>{" "}
              {eta} minutes
            </p>
          )}

        <p
          style={{
            color: "#64748b",
            fontSize: "13px",
            marginBottom: 0,
          }}
        >
          Hospital matching is based on emergency
          requirements, capabilities, distance,
          rating and demo trust information.
        </p>
      </div>
    </div>
  );
}

// ============================================================
// AMBULANCE TRACKING
// ============================================================

function AmbulanceTrackingPanel({
  tracking,
  loading,
  error,
}) {
  return (
    <div
      style={{
        background: "white",
        borderRadius: "16px",
        padding: "24px",
        marginBottom: "20px",
        boxShadow:
          "0 4px 18px rgba(0,0,0,0.07)",
      }}
    >
      <h2 style={{ marginTop: 0 }}>
        🚑 Live Ambulance Tracking
      </h2>

      {loading && (
        <p>
          Loading ambulance tracking...
        </p>
      )}

      {error && (
        <div
          style={{
            background: "#fee2e2",
            color: "#991b1b",
            padding: "12px",
            borderRadius: "8px",
          }}
        >
          ❌ {error}
        </div>
      )}

      {tracking && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "12px",
            }}
          >
            <InfoCard
              title="Vehicle"
              value={
                tracking?.ambulance
                  ?.vehicle_number ||
                "MR-DEMO-01"
              }
            />

            <InfoCard
              title="Status"
              value={
                tracking?.ambulance?.status ||
                "UNKNOWN"
              }
            />

            <InfoCard
              title="Distance"
              value={
                tracking?.tracking
                  ?.distance_km !== undefined
                  ? `${tracking.tracking.distance_km} km`
                  : "Calculating..."
              }
            />

            <InfoCard
              title="Demo ETA"
              value={
                tracking?.tracking
                  ?.eta_minutes !== undefined
                  ? `${tracking.tracking.eta_minutes} min`
                  : "Calculating..."
              }
            />
          </div>

          <div
            style={{
              marginTop: "15px",
              background: "#f8fafc",
              padding: "15px",
              borderRadius: "10px",
            }}
          >
            📍 Ambulance Location:{" "}
            <strong>
              {tracking?.ambulance?.latitude ??
                "—"}
              ,{" "}
              {tracking?.ambulance?.longitude ??
                "—"}
            </strong>
          </div>

          <p
            style={{
              color: "#64748b",
              fontSize: "13px",
            }}
          >
            {tracking?.eta_note ||
              "Demo ETA is simulated and does not use live traffic."}
          </p>
        </>
      )}
    </div>
  );
}

// ============================================================
// TIMELINE
// ============================================================

function TimelinePanel({ timeline }) {
  return (
    <div
      style={{
        background: "white",
        borderRadius: "16px",
        padding: "24px",
        marginBottom: "20px",
        boxShadow:
          "0 4px 18px rgba(0,0,0,0.07)",
      }}
    >
      <h2 style={{ marginTop: 0 }}>
        🕒 Emergency Timeline
      </h2>

      <div>
        {timeline.map((item, index) => (
          <div
            key={
              item.id ||
              `${item.status}-${index}`
            }
            style={{
              display: "flex",
              gap: "15px",
              paddingBottom: "18px",
              marginBottom: "18px",
              borderBottom:
                index !== timeline.length - 1
                  ? "1px solid #e5e7eb"
                  : "none",
            }}
          >
            <div
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "50%",
                background: "#2563eb",
                marginTop: "5px",
                flexShrink: 0,
              }}
            />

            <div>
              <strong>
                {item.status}
              </strong>

              <p
                style={{
                  margin: "5px 0",
                  color: "#4b5563",
                }}
              >
                {item.message}
              </p>

              {item.created_at && (
                <small
                  style={{
                    color: "#9ca3af",
                  }}
                >
                  {new Date(
                    item.created_at
                  ).toLocaleString()}
                </small>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// SMALL UI COMPONENTS
// ============================================================

function InfoCard({ title, value }) {
  return (
    <div
      style={{
        background: "#f8fafc",
        borderRadius: "10px",
        padding: "15px",
        border: "1px solid #e5e7eb",
      }}
    >
      <div
        style={{
          color: "#64748b",
          fontSize: "13px",
          marginBottom: "6px",
        }}
      >
        {title}
      </div>

      <strong
        style={{
          color: "#111827",
          wordBreak: "break-word",
        }}
      >
        {value}
      </strong>
    </div>
  );
}

// ============================================================
// STYLES
// ============================================================

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 12px",
  border: "1px solid #d1d5db",
  borderRadius: "8px",
  fontSize: "14px",
};

const blueButton = {
  flex: 1,
  minWidth: "180px",
  padding: "13px 18px",
  border: "none",
  borderRadius: "9px",
  background: "#2563eb",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const redButton = {
  flex: 1,
  minWidth: "180px",
  padding: "13px 18px",
  border: "none",
  borderRadius: "9px",
  background: "#dc2626",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

const grayButton = {
  flex: 1,
  minWidth: "180px",
  padding: "13px 18px",
  border: "none",
  borderRadius: "9px",
  background: "#6b7280",
  color: "white",
  fontWeight: "bold",
  cursor: "pointer",
};

function navButton(active) {
  return {
    padding: "10px 15px",
    border: "none",
    borderRadius: "8px",
    background: active
      ? "#2563eb"
      : "#e5e7eb",
    color: active
      ? "white"
      : "#374151",
    fontWeight: "bold",
    cursor: "pointer",
  };
}

export default App;