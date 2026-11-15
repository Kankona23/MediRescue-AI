import { useEffect, useRef, useState } from "react";

const API_BASE = "http://127.0.0.1:8000";

const DEMO_AMBULANCE_ID =
  "3fc8ae8d-27d8-4cd6-b5dc-1dd6bac363b4";

/*
|--------------------------------------------------------------------------
| STATUS NORMALIZATION
|--------------------------------------------------------------------------
| Backend may return:
|
| ASSIGNED
| AMBULANCE_ASSIGNED
|
| EN_ROUTE
| AMBULANCE_EN_ROUTE
|
| ARRIVED
| AMBULANCE_ARRIVED
|
| Internally we use:
| AVAILABLE
| ASSIGNED
| EN_ROUTE
| ARRIVED
|--------------------------------------------------------------------------
*/

function normalizeAmbulanceStatus(status) {
  if (!status) {
    return "UNKNOWN";
  }

  const value = String(status).trim().toUpperCase();

  if (value === "AMBULANCE_ASSIGNED") {
    return "ASSIGNED";
  }

  if (value === "AMBULANCE_EN_ROUTE") {
    return "EN_ROUTE";
  }

  if (value === "AMBULANCE_ARRIVED") {
    return "ARRIVED";
  }

  return value;
}

function AmbulanceDashboard() {
  const [ambulance, setAmbulance] = useState(null);
  const [emergencyId, setEmergencyId] = useState("");

  const [tracking, setTracking] = useState(null);

  const [loading, setLoading] = useState(false);
  const [journeyStarted, setJourneyStarted] = useState(false);
  const [moving, setMoving] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  /*
  |--------------------------------------------------------------------------
  | REFS
  |--------------------------------------------------------------------------
  */

  const movementInterval = useRef(null);
  const emergencyIdRef = useRef("");
  const statusRef = useRef("UNKNOWN");
  const movingRef = useRef(false);

  /*
  |--------------------------------------------------------------------------
  | KEEP REFS IN SYNC
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    emergencyIdRef.current = emergencyId;
  }, [emergencyId]);

  useEffect(() => {
    movingRef.current = moving;
  }, [moving]);

  /*
  |--------------------------------------------------------------------------
  | CURRENT AMBULANCE STATUS
  |--------------------------------------------------------------------------
  */

  const currentAmbulanceStatus = normalizeAmbulanceStatus(
    ambulance?.status ||
      ambulance?.ambulance?.status ||
      tracking?.ambulance?.status
  );

  useEffect(() => {
    statusRef.current = currentAmbulanceStatus;
  }, [currentAmbulanceStatus]);

  /*
  |--------------------------------------------------------------------------
  | STOP AUTOMATIC MOVEMENT
  |--------------------------------------------------------------------------
  */

  const stopAutomaticMovement = () => {
    if (movementInterval.current) {
      clearInterval(movementInterval.current);
      movementInterval.current = null;
    }
  };

  /*
  |--------------------------------------------------------------------------
  | LOAD AMBULANCE
  |--------------------------------------------------------------------------
  */

  const loadAmbulance = async () => {
    try {
      const response = await fetch(
        `${API_BASE}/ambulance/${DEMO_AMBULANCE_ID}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.detail || "Could not load ambulance."
        );
      }

      setAmbulance(data);

      return data;
    } catch (err) {
      console.error("Load ambulance error:", err);

      setError(
        err.message || "Could not load ambulance."
      );

      return null;
    }
  };

  /*
  |--------------------------------------------------------------------------
  | LOAD TRACKING
  |--------------------------------------------------------------------------
  */

  const loadTracking = async () => {
    const id = emergencyIdRef.current.trim();

    if (!id) {
      return null;
    }

    try {
      const response = await fetch(
        `${API_BASE}/ambulance/tracking/${DEMO_AMBULANCE_ID}/${id}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.detail || "Could not load tracking."
        );
      }

      setTracking(data);

      /*
       * Normalize backend status.
       */
      const rawStatus =
        data?.ambulance?.status ||
        "UNKNOWN";

      const status =
        normalizeAmbulanceStatus(rawStatus);

      statusRef.current = status;

      /*
       * Keep ambulance state synchronized with tracking.
       */
      if (data?.ambulance) {
        setAmbulance((previous) => ({
          ...(previous || {}),
          ...data.ambulance,
          status: rawStatus,
        }));
      }

      /*
       * EN_ROUTE -> automatic movement
       */
      if (status === "EN_ROUTE") {
        setJourneyStarted(true);

        if (!movementInterval.current) {
          startAutomaticMovement(false);
        }
      }

      /*
       * ARRIVED -> stop movement
       */
      if (status === "ARRIVED") {
        setJourneyStarted(false);
        stopAutomaticMovement();
      }

      /*
       * AVAILABLE -> stop movement
       */
      if (status === "AVAILABLE") {
        setJourneyStarted(false);
        stopAutomaticMovement();
      }

      return data;
    } catch (err) {
      console.error("Tracking error:", err);

      /*
       * Tracking polling should not continuously
       * display the same error.
       */
      return null;
    }
  };

  /*
  |--------------------------------------------------------------------------
  | INITIAL LOAD
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    loadAmbulance();

    return () => {
      stopAutomaticMovement();
    };
  }, []);

  /*
  |--------------------------------------------------------------------------
  | LOAD TRACKING WHEN EMERGENCY ID CHANGES
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    emergencyIdRef.current = emergencyId;

    if (!emergencyId.trim()) {
      setTracking(null);
      return;
    }

    loadTracking();

    const trackingInterval = setInterval(() => {
      loadTracking();
    }, 5000);

    return () => {
      clearInterval(trackingInterval);
    };
  }, [emergencyId]);

  /*
  |--------------------------------------------------------------------------
  | ASSIGN AMBULANCE
  |--------------------------------------------------------------------------
  */

  const assignAmbulance = async () => {
    const id = emergencyId.trim();

    if (!id) {
      setError("Enter an Emergency ID first.");
      return;
    }

    /*
     * Ambulance must be AVAILABLE.
     */
    if (statusRef.current !== "AVAILABLE") {
      setError(
        `Ambulance is currently ${statusRef.current}. It must be AVAILABLE before assignment.`
      );
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_BASE}/ambulance/${DEMO_AMBULANCE_ID}/assign/${id}`,
        {
          method: "POST",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.detail ||
            "Ambulance assignment failed."
        );
      }

      /*
       * Normalize returned status.
       */
      const rawStatus =
        data?.status ||
        data?.ambulance?.status ||
        "ASSIGNED";

      const normalizedStatus =
        normalizeAmbulanceStatus(rawStatus);

      statusRef.current = normalizedStatus;

      setAmbulance({
        ...(data || {}),
        status: normalizedStatus,
      });

      setMessage(
        "🚑 Ambulance assigned successfully."
      );

      /*
       * Load tracking after assignment.
       */
      await loadTracking();

    } catch (err) {
      console.error("Assignment error:", err);

      setError(
        err.message ||
          "Could not assign ambulance."
      );
    } finally {
      setLoading(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | START JOURNEY
  |--------------------------------------------------------------------------
  */

  const startJourney = async () => {
    const id = emergencyIdRef.current.trim();

    if (!id) {
      setError("Enter an Emergency ID first.");
      return;
    }

    const status = statusRef.current;

    /*
     * Already EN_ROUTE.
     *
     * Just resume movement.
     */
    if (status === "EN_ROUTE") {
      setJourneyStarted(true);

      setMessage(
        "🚗 Ambulance is already en route. Automatic movement resumed."
      );

      if (!movementInterval.current) {
        startAutomaticMovement(false);
      }

      return;
    }

    /*
     * Already arrived.
     */
    if (status === "ARRIVED") {
      setError(
        "This ambulance has already arrived."
      );
      return;
    }

    /*
     * IMPORTANT FIX:
     *
     * Accept both:
     *
     * ASSIGNED
     * AMBULANCE_ASSIGNED
     *
     * because backend/frontend versions may use
     * either status.
     */
    if (
      status !== "ASSIGNED" &&
      status !== "AMBULANCE_ASSIGNED"
    ) {
      setError(
        `Ambulance must be ASSIGNED before starting the journey. Current status: ${status}`
      );
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_BASE}/ambulance/${DEMO_AMBULANCE_ID}/en-route/${id}`,
        {
          method: "POST",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.detail ||
            "Could not start journey."
        );
      }

      /*
       * Normalize backend response.
       */
      const rawStatus =
        data?.status ||
        data?.ambulance?.status ||
        "EN_ROUTE";

      const normalizedStatus =
        normalizeAmbulanceStatus(rawStatus);

      statusRef.current = normalizedStatus;

      setAmbulance({
        ...(data || {}),
        status: normalizedStatus,
      });

      setJourneyStarted(true);

      setMessage(
        "🚗 Journey started. Automatic movement is active."
      );

      /*
       * Load latest tracking first.
       */
      await loadTracking();

      /*
       * Start automatic movement.
       */
      if (!movementInterval.current) {
        startAutomaticMovement(true);
      }

    } catch (err) {
      console.error("Start journey error:", err);

      setError(
        err.message ||
          "Could not start journey."
      );
    } finally {
      setLoading(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | MOVE AMBULANCE ONCE
  |--------------------------------------------------------------------------
  */

  const moveAmbulance = async () => {
    const id = emergencyIdRef.current.trim();

    if (!id) {
      return;
    }

    /*
     * Prevent overlapping movement requests.
     */
    if (movingRef.current) {
      return;
    }

    /*
     * IMPORTANT:
     * Use ref instead of old React state.
     * This prevents stale-state problems inside
     * setInterval().
     */
    if (statusRef.current !== "EN_ROUTE") {
      return;
    }

    setMoving(true);
    movingRef.current = true;

    try {
      const response = await fetch(
        `${API_BASE}/ambulance/${DEMO_AMBULANCE_ID}/move/${id}`,
        {
          method: "POST",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.detail ||
            "Ambulance movement failed."
        );
      }

      /*
       * Normalize movement response.
       */
      const rawStatus =
        data?.status ||
        data?.ambulance?.status ||
        "EN_ROUTE";

      const normalizedStatus =
        normalizeAmbulanceStatus(rawStatus);

      statusRef.current = normalizedStatus;

      setAmbulance({
        ...(data || {}),
        status: normalizedStatus,
      });

      /*
       * Update tracking immediately.
       */
      const trackingData =
        await loadTracking();

      const finalRawStatus =
        data?.status ||
        data?.ambulance?.status ||
        trackingData?.ambulance?.status ||
        statusRef.current;

      const finalStatus =
        normalizeAmbulanceStatus(
          finalRawStatus
        );

      statusRef.current = finalStatus;

      /*
       * Stop when ARRIVED.
       */
      if (finalStatus === "ARRIVED") {
        setJourneyStarted(false);

        stopAutomaticMovement();

        setMessage(
          "🏥 Ambulance has arrived at the emergency location."
        );
      }

    } catch (err) {
      console.error(
        "Movement error:",
        err
      );

      /*
       * Don't spam UI with harmless
       * "not en route" errors.
       */
      if (
        !err.message
          ?.toLowerCase()
          .includes("not en route")
      ) {
        setError(
          err.message ||
            "Could not move ambulance."
        );
      }

    } finally {
      setMoving(false);
      movingRef.current = false;
    }
  };

  /*
  |--------------------------------------------------------------------------
  | AUTOMATIC MOVEMENT
  |--------------------------------------------------------------------------
  */

  const startAutomaticMovement = (
    moveImmediately = true
  ) => {
    /*
     * Prevent duplicate intervals.
     */
    if (movementInterval.current) {
      return;
    }

    /*
     * Immediate movement.
     */
    if (moveImmediately) {
      /*
       * Give React/backend state a moment to settle.
       */
      setTimeout(() => {
        if (
          statusRef.current === "EN_ROUTE"
        ) {
          moveAmbulance();
        }
      }, 300);
    }

    /*
     * Continue every 5 seconds.
     */
    movementInterval.current =
      setInterval(() => {
        if (
          statusRef.current === "EN_ROUTE"
        ) {
          moveAmbulance();
        } else {
          stopAutomaticMovement();
        }
      }, 5000);
  };

  /*
  |--------------------------------------------------------------------------
  | MANUAL ARRIVAL
  |--------------------------------------------------------------------------
  */

  const markArrived = async () => {
    const id = emergencyIdRef.current.trim();

    if (!id) {
      setError("Enter an Emergency ID first.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_BASE}/ambulance/${DEMO_AMBULANCE_ID}/arrived/${id}`,
        {
          method: "POST",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.detail ||
            "Could not mark ambulance as arrived."
        );
      }

      const rawStatus =
        data?.status ||
        data?.ambulance?.status ||
        "ARRIVED";

      const normalizedStatus =
        normalizeAmbulanceStatus(rawStatus);

      statusRef.current = normalizedStatus;

      setAmbulance({
        ...(data || {}),
        status: normalizedStatus,
      });

      setJourneyStarted(false);

      stopAutomaticMovement();

      setMessage(
        "🏥 Ambulance marked as ARRIVED."
      );

      await loadTracking();

    } catch (err) {
      console.error(
        "Arrival error:",
        err
      );

      setError(
        err.message ||
          "Could not mark arrival."
      );

    } finally {
      setLoading(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | RESET DEMO
  |--------------------------------------------------------------------------
  */

  const resetDemoAmbulance = async () => {
    setLoading(true);
    setError("");
    setMessage("");

    stopAutomaticMovement();

    try {
      const response = await fetch(
        `${API_BASE}/ambulance/reset-demo/${DEMO_AMBULANCE_ID}`,
        {
          method: "POST",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.detail ||
            "Could not reset demo ambulance."
        );
      }

      const rawStatus =
        data?.status ||
        data?.ambulance?.status ||
        "AVAILABLE";

      const normalizedStatus =
        normalizeAmbulanceStatus(rawStatus);

      statusRef.current = normalizedStatus;

      setAmbulance({
        ...(data || {}),
        status: normalizedStatus,
      });

      setTracking(null);
      setJourneyStarted(false);

      setMessage(
        "🔄 Demo ambulance reset to AVAILABLE."
      );

    } catch (err) {
      console.error(
        "Reset ambulance error:",
        err
      );

      setError(
        err.message ||
          "Could not reset ambulance."
      );

    } finally {
      setLoading(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | STATUS COLOR
  |--------------------------------------------------------------------------
  */

  const getStatusColor = () => {
    switch (currentAmbulanceStatus) {
      case "AVAILABLE":
        return "#16a34a";

      case "ASSIGNED":
        return "#ea580c";

      case "EN_ROUTE":
        return "#2563eb";

      case "ARRIVED":
        return "#7c3aed";

      default:
        return "#64748b";
    }
  };

  /*
  |--------------------------------------------------------------------------
  | RENDER
  |--------------------------------------------------------------------------
  */

  return (
    <div
      style={{
        minHeight: "100vh",
        padding: "30px",
        background: "#f1f5f9",
        fontFamily: "Arial, sans-serif",
      }}
    >

      {/* =====================================================
          HEADER
      ===================================================== */}

      <div
        style={{
          maxWidth: "1100px",
          margin: "0 auto 25px",
          background: "#ffffff",
          padding: "25px",
          borderRadius: "15px",
          boxShadow:
            "0 4px 15px rgba(0,0,0,0.08)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "20px",
          }}
        >
          <div>
            <h1 style={{ margin: 0 }}>
              🚑 Ambulance Dashboard
            </h1>

            <p
              style={{
                color: "#64748b",
              }}
            >
              MediRescue AI — Demo Ambulance
              Control
            </p>
          </div>

          <div
            style={{
              background: "#fee2e2",
              color: "#991b1b",
              padding: "8px 14px",
              borderRadius: "20px",
              fontWeight: "bold",
            }}
          >
            DEMO MODE
          </div>
        </div>
      </div>

      {/* =====================================================
          MAIN INFORMATION
      ===================================================== */}

      <div
        style={{
          maxWidth: "1100px",
          margin: "0 auto",
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "20px",
        }}
      >

        {/* AMBULANCE INFORMATION */}

        <div style={cardStyle}>
          <h2>
            🚑 Ambulance Information
          </h2>

          {ambulance ? (
            <div>
              <p>
                <strong>
                  Vehicle:
                </strong>{" "}
                {ambulance.vehicle_number ||
                  ambulance.ambulance
                    ?.vehicle_number ||
                  "MR-DEMO-01"}
              </p>

              <p>
                <strong>
                  Status:
                </strong>{" "}

                <span
                  style={{
                    fontWeight: "bold",
                    color: getStatusColor(),
                  }}
                >
                  {currentAmbulanceStatus}
                </span>
              </p>

              <p>
                <strong>
                  Ambulance ID:
                </strong>
              </p>

              <small
                style={{
                  wordBreak: "break-all",
                  color: "#64748b",
                }}
              >
                {DEMO_AMBULANCE_ID}
              </small>
            </div>
          ) : (
            <p>
              Loading ambulance...
            </p>
          )}
        </div>

        {/* EMERGENCY */}

        <div style={cardStyle}>
          <h2>
            🚨 Emergency
          </h2>

          <label>
            Emergency ID
          </label>

          <input
            type="text"
            value={emergencyId}
            onChange={(e) => {
              const value =
                e.target.value;

              setEmergencyId(value);
              emergencyIdRef.current =
                value;
            }}
            placeholder="Enter Emergency ID"
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "12px",
              marginTop: "8px",
              border:
                "1px solid #cbd5e1",
              borderRadius: "8px",
              fontSize: "14px",
            }}
          />

          <p
            style={{
              fontSize: "13px",
              color: "#64748b",
              marginTop: "10px",
            }}
          >
            Enter the Emergency ID
            created from the User
            Dashboard.
          </p>
        </div>

      </div>

      {/* =====================================================
          MESSAGES
      ===================================================== */}

      <div
        style={{
          maxWidth: "1100px",
          margin: "20px auto",
        }}
      >
        {message && (
          <div
            style={{
              padding: "15px",
              background: "#dcfce7",
              color: "#166534",
              borderRadius: "10px",
              marginBottom: "10px",
            }}
          >
            {message}
          </div>
        )}

        {error && (
          <div
            style={{
              padding: "15px",
              background: "#fee2e2",
              color: "#991b1b",
              borderRadius: "10px",
            }}
          >
            ❌ {error}
          </div>
        )}
      </div>

      {/* =====================================================
          CONTROLS
      ===================================================== */}

      <div
        style={{
          maxWidth: "1100px",
          margin: "20px auto",
          background: "#ffffff",
          padding: "25px",
          borderRadius: "15px",
          boxShadow:
            "0 4px 15px rgba(0,0,0,0.08)",
        }}
      >
        <h2>
          🎛️ Ambulance Controls
        </h2>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            marginTop: "20px",
          }}
        >

          {/* ASSIGN */}

          <button
            onClick={assignAmbulance}
            disabled={
              loading ||
              !emergencyId.trim() ||
              currentAmbulanceStatus !==
                "AVAILABLE"
            }
            style={{
              ...buttonStyle("#2563eb"),
              opacity:
                currentAmbulanceStatus !==
                "AVAILABLE"
                  ? 0.5
                  : 1,
              cursor:
                currentAmbulanceStatus !==
                "AVAILABLE"
                  ? "not-allowed"
                  : "pointer",
            }}
          >
            📌 Assign Ambulance
          </button>

          {/* START JOURNEY */}

          <button
            onClick={startJourney}
            disabled={
              loading ||
              !emergencyId.trim() ||
              currentAmbulanceStatus ===
                "ARRIVED"
            }
            style={{
              ...buttonStyle("#16a34a"),
              opacity:
                loading ||
                !emergencyId.trim() ||
                currentAmbulanceStatus ===
                  "ARRIVED"
                  ? 0.5
                  : 1,
            }}
          >
            {currentAmbulanceStatus ===
            "EN_ROUTE"
              ? "🔄 Resume Journey"
              : "🚗 Start Journey"}
          </button>

          {/* MOVE ONCE */}

          <button
            onClick={moveAmbulance}
            disabled={
              moving ||
              currentAmbulanceStatus !==
                "EN_ROUTE"
            }
            style={{
              ...buttonStyle("#f59e0b"),
              opacity:
                moving ||
                currentAmbulanceStatus !==
                  "EN_ROUTE"
                  ? 0.5
                  : 1,
            }}
          >
            📍 Move Once
          </button>

          {/* ARRIVED */}

          <button
            onClick={markArrived}
            disabled={
              loading ||
              !emergencyId.trim() ||
              currentAmbulanceStatus ===
                "AVAILABLE"
            }
            style={{
              ...buttonStyle("#7c3aed"),
              opacity:
                loading ||
                !emergencyId.trim() ||
                currentAmbulanceStatus ===
                  "AVAILABLE"
                  ? 0.5
                  : 1,
            }}
          >
            🏥 Mark Arrived
          </button>

          {/* RESET */}

          <button
            onClick={resetDemoAmbulance}
            disabled={loading}
            style={{
              ...buttonStyle("#64748b"),
              opacity: loading ? 0.5 : 1,
            }}
          >
            🔄 Reset Demo
          </button>

        </div>

        {/* =====================================================
            AUTOMATIC MOVEMENT MESSAGE
        ===================================================== */}

        {journeyStarted && (
          <div
            style={{
              marginTop: "20px",
              padding: "15px",
              background: "#eff6ff",
              color: "#1e40af",
              borderRadius: "10px",
            }}
          >
            🚗{" "}
            <strong>
              Automatic movement is active.
            </strong>

            <br />

            The ambulance will move
            approximately every 5 seconds
            in demo mode.
          </div>
        )}

        {/* ASSIGNED */}

        {currentAmbulanceStatus ===
          "ASSIGNED" && (
          <div
            style={{
              marginTop: "15px",
              padding: "15px",
              background: "#fff7ed",
              color: "#9a3412",
              borderRadius: "10px",
            }}
          >
            📌 Ambulance is assigned
            to this emergency.

            <br />

            Click{" "}
            <strong>
              Start Journey
            </strong>{" "}
            to begin movement.
          </div>
        )}

        {/* EN ROUTE */}

        {currentAmbulanceStatus ===
          "EN_ROUTE" && (
          <div
            style={{
              marginTop: "15px",
              padding: "15px",
              background: "#eff6ff",
              color: "#1d4ed8",
              borderRadius: "10px",
            }}
          >
            🚑 Ambulance is
            currently en route.

            <br />

            Automatic movement is being
            simulated.
          </div>
        )}

        {/* ARRIVED */}

        {currentAmbulanceStatus ===
          "ARRIVED" && (
          <div
            style={{
              marginTop: "15px",
              padding: "15px",
              background: "#f0fdf4",
              color: "#166534",
              borderRadius: "10px",
            }}
          >
            🏥 Ambulance has arrived
            at the emergency location.
          </div>
        )}

      </div>

      {/* =====================================================
          LIVE TRACKING
      ===================================================== */}

      <div
        style={{
          maxWidth: "1100px",
          margin: "20px auto",
          background: "#ffffff",
          padding: "25px",
          borderRadius: "15px",
          boxShadow:
            "0 4px 15px rgba(0,0,0,0.08)",
        }}
      >
        <h2>
          📍 Live Ambulance Tracking
        </h2>

        {!tracking ? (
          <p
            style={{
              color: "#64748b",
            }}
          >
            Enter an Emergency ID to
            load tracking information.
          </p>
        ) : (
          <>
            {/* TRACKING BOXES */}

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "15px",
                marginTop: "20px",
              }}
            >
              <TrackingBox
                title="Status"
                value={normalizeAmbulanceStatus(
                  tracking.ambulance?.status
                )}
              />

              <TrackingBox
                title="Vehicle"
                value={
                  tracking.ambulance
                    ?.vehicle_number ||
                  "MR-DEMO-01"
                }
              />

              <TrackingBox
                title="Distance"
                value={`${tracking.tracking?.distance_km ?? "-"} km`}
              />

              <TrackingBox
                title="ETA"
                value={`${tracking.tracking?.eta_minutes ?? "-"} min`}
              />
            </div>

            {/* CURRENT LOCATION */}

            <div
              style={{
                marginTop: "20px",
                padding: "20px",
                background: "#f8fafc",
                borderRadius: "10px",
              }}
            >
              <h3>
                🚑 Current Ambulance
                Location
              </h3>

              <p>
                Latitude:{" "}
                <strong>
                  {
                    tracking.ambulance
                      ?.latitude
                  }
                </strong>
              </p>

              <p>
                Longitude:{" "}
                <strong>
                  {
                    tracking.ambulance
                      ?.longitude
                  }
                </strong>
              </p>
            </div>

            {/* PATIENT LOCATION */}

            <div
              style={{
                marginTop: "15px",
                padding: "20px",
                background: "#fef2f2",
                borderRadius: "10px",
              }}
            >
              <h3>
                🏥 Patient Location
              </h3>

              <p>
                Latitude:{" "}
                <strong>
                  {
                    tracking.emergency
                      ?.latitude
                  }
                </strong>
              </p>

              <p>
                Longitude:{" "}
                <strong>
                  {
                    tracking.emergency
                      ?.longitude
                  }
                </strong>
              </p>
            </div>

            {/* VISUAL TRACK */}

            <div
              style={{
                marginTop: "25px",
                padding: "25px",
                background: "#f8fafc",
                borderRadius: "10px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent:
                    "space-between",
                  alignItems: "center",
                }}
              >
                <span
                  style={{
                    fontSize: "30px",
                  }}
                >
                  🚑
                </span>

                <div
                  style={{
                    flex: 1,
                    height: "6px",
                    background: "#cbd5e1",
                    margin: "0 15px",
                    borderRadius: "10px",
                  }}
                />

                <span
                  style={{
                    fontSize: "30px",
                  }}
                >
                  🏥
                </span>
              </div>

              <p
                style={{
                  textAlign: "center",
                  color: "#64748b",
                }}
              >
                {
                  tracking.tracking
                    ?.distance_km
                }{" "}
                km remaining • ETA{" "}
                {
                  tracking.tracking
                    ?.eta_minutes
                }{" "}
                min
              </p>
            </div>

            <p
              style={{
                marginTop: "15px",
                fontSize: "13px",
                color: "#64748b",
              }}
            >
              ℹ️{" "}
              {tracking.eta_note ||
                "Demo ETA based on assumed 30 km/h speed; not live traffic."}
            </p>
          </>
        )}
      </div>

      {/* =====================================================
          FOOTER
      ===================================================== */}

      <div
        style={{
          maxWidth: "1100px",
          margin: "30px auto",
          textAlign: "center",
          color: "#64748b",
        }}
      >
        MediRescue AI • Ambulance
        Demo Dashboard
      </div>

    </div>
  );
}

/*
|--------------------------------------------------------------------------
| TRACKING BOX
|--------------------------------------------------------------------------
*/

function TrackingBox({
  title,
  value,
}) {
  return (
    <div
      style={{
        padding: "20px",
        background: "#f8fafc",
        borderRadius: "10px",
        border:
          "1px solid #e2e8f0",
      }}
    >
      <div
        style={{
          color: "#64748b",
          fontSize: "13px",
          marginBottom: "8px",
        }}
      >
        {title}
      </div>

      <strong
        style={{
          fontSize: "18px",
        }}
      >
        {value}
      </strong>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| CARD STYLE
|--------------------------------------------------------------------------
*/

const cardStyle = {
  background: "#ffffff",
  padding: "25px",
  borderRadius: "15px",
  boxShadow:
    "0 4px 15px rgba(0,0,0,0.08)",
};

/*
|--------------------------------------------------------------------------
| BUTTON STYLE
|--------------------------------------------------------------------------
*/

function buttonStyle(background) {
  return {
    background,
    color: "#ffffff",
    border: "none",
    padding: "12px 18px",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: "bold",
    fontSize: "14px",
  };
}

export default AmbulanceDashboard;