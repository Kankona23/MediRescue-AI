import React, { useEffect, useMemo, useRef, useState } from "react";

const API_BASE = "http://127.0.0.1:8000";

function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [emergencies, setEmergencies] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [ambulances, setAmbulances] = useState([]);

  const [selectedEmergency, setSelectedEmergency] = useState(null);
  const [selectedTimeline, setSelectedTimeline] = useState([]);

  const [activeTab, setActiveTab] = useState("overview");

  const [loading, setLoading] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [error, setError] = useState("");
  const [detailsError, setDetailsError] = useState("");

  // Prevent an old emergency-details request from restoring stale data
  // after the demo has been reset or another emergency is selected.
  const detailsRequestRef = useRef(0);

  // ============================================================
  // HELPERS
  // ============================================================

  const safe = (value, fallback = "N/A") => {
    if (
      value === null ||
      value === undefined ||
      value === ""
    ) {
      return fallback;
    }

    return value;
  };

  const formatDate = (value) => {
    if (!value) {
      return "N/A";
    }

    try {
      return new Date(value).toLocaleString();
    } catch {
      return value;
    }
  };

  /*
   * Emergency location can come from backend in different forms:
   *
   * location: {
   *   latitude: 22.5726,
   *   longitude: 88.3639
   * }
   *
   * OR:
   *
   * latitude: 22.5726
   * longitude: 88.3639
   */

  const getLatitude = (emergency) => {
    if (!emergency) {
      return null;
    }

    const value =
      emergency.latitude ??
      emergency.location_latitude ??
      emergency.lat ??
      emergency.location?.latitude ??
      emergency.location?.lat;

    const number = Number(value);

    return Number.isFinite(number) ? number : null;
  };

  const getLongitude = (emergency) => {
    if (!emergency) {
      return null;
    }

    const value =
      emergency.longitude ??
      emergency.location_longitude ??
      emergency.lon ??
      emergency.lng ??
      emergency.location?.longitude ??
      emergency.location?.lon ??
      emergency.location?.lng;

    const number = Number(value);

    return Number.isFinite(number) ? number : null;
  };

  const getEmergencyId = (emergency) => {
    return (
      emergency?.id ||
      emergency?.emergency_id ||
      emergency?.emergencyId ||
      null
    );
  };

  // ============================================================
  // LOAD SUMMARY
  // ============================================================

  const loadSummary = async () => {
    try {
      const response = await fetch(
        `${API_BASE}/admin/summary`
      );

      if (!response.ok) {
        throw new Error(
          `Summary request failed: ${response.status}`
        );
      }

      const data = await response.json();

      setSummary(data);
    } catch (err) {
      console.error("Summary error:", err);
      setError(
        err.message || "Failed to load admin summary."
      );
    }
  };

  // ============================================================
  // LOAD EMERGENCIES
  // ============================================================

  const loadEmergencies = async () => {
    try {
      const response = await fetch(
        `${API_BASE}/admin/emergencies`
      );

      if (!response.ok) {
        throw new Error(
          `Emergency request failed: ${response.status}`
        );
      }

      const data = await response.json();

      const records = Array.isArray(data)
        ? data
        : data.emergencies ||
          data.records ||
          [];

      setEmergencies(records);
    } catch (err) {
      console.error(
        "Emergency loading error:",
        err
      );

      setError(
        err.message ||
          "Failed to load emergencies."
      );
    }
  };

  // ============================================================
  // LOAD HOSPITALS
  // ============================================================

  const loadHospitals = async () => {
    try {
      const response = await fetch(
        `${API_BASE}/admin/hospitals`
      );

      if (!response.ok) {
        throw new Error(
          `Hospital request failed: ${response.status}`
        );
      }

      const data = await response.json();

      const records = Array.isArray(data)
        ? data
        : data.hospitals ||
          data.records ||
          [];

      setHospitals(records);
    } catch (err) {
      console.error(
        "Hospital loading error:",
        err
      );
    }
  };

  // ============================================================
  // LOAD AMBULANCES
  // ============================================================

  const loadAmbulances = async () => {
    try {
      const response = await fetch(
        `${API_BASE}/admin/ambulances`
      );

      if (!response.ok) {
        throw new Error(
          `Ambulance request failed: ${response.status}`
        );
      }

      const data = await response.json();

      const records = Array.isArray(data)
        ? data
        : data.ambulances ||
          data.records ||
          [];

      setAmbulances(records);
    } catch (err) {
      console.error(
        "Ambulance loading error:",
        err
      );
    }
  };

  // ============================================================
  // RESET ENTIRE DEMO
  // ============================================================

  const resetEntireDemo = async () => {
    const confirmed = window.confirm(
      "Reset the entire MediRescue AI demo?\\n\\n" +
        "This will clear all emergency records and reset the demo ambulance to AVAILABLE."
    );

    if (!confirmed) {
      return;
    }

    try {
      setLoading(true);
      setError("");
      // Invalidate any emergency-details request that may still be running.
      detailsRequestRef.current += 1;

      setSelectedEmergency(null);
      setSelectedTimeline([]);
      setDetailsError("");
      setDetailsLoading(false);

      const response = await fetch(
        `${API_BASE}/admin/reset-demo`,
        {
          method: "POST",
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Reset failed (${response.status}): ${errorText}`
        );
      }

      const data = await response.json();

      console.log("Demo reset response:", data);

      await loadAllData();
      setActiveTab("overview");
    } catch (err) {
      console.error("Demo reset error:", err);
      setError(
        err.message ||
          "Failed to reset the MediRescue AI demo."
      );
      setLoading(false);
    }
  };

  // ============================================================
  // LOAD EVERYTHING
  // ============================================================

  const loadAllData = async () => {
    setLoading(true);
    setError("");

    await Promise.all([
      loadSummary(),
      loadEmergencies(),
      loadHospitals(),
      loadAmbulances(),
    ]);

    setLoading(false);
  };

  // ============================================================
  // INITIAL LOAD + AUTO REFRESH
  // ============================================================

  useEffect(() => {
    loadAllData();

    const interval = setInterval(() => {
      loadSummary();
      loadEmergencies();
      loadHospitals();
      loadAmbulances();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  // ============================================================
  // LOAD EMERGENCY DETAILS
  // ============================================================

  const openEmergencyDetails = async (
    emergency
  ) => {
    const requestId = ++detailsRequestRef.current;

    const emergencyId =
      getEmergencyId(emergency);

    if (!emergencyId) {
      setDetailsError(
        "Emergency ID is missing."
      );
      return;
    }

    setSelectedEmergency(emergency);
    setSelectedTimeline([]);
    setDetailsError("");
    setDetailsLoading(true);

    try {
      // --------------------------------------------------------
      // Emergency details
      // --------------------------------------------------------

      const detailResponse =
        await fetch(
          `${API_BASE}/admin/emergencies/${emergencyId}`
        );

      if (!detailResponse.ok) {
        throw new Error(
          `Emergency details request failed: ${detailResponse.status}`
        );
      }

      const detailData =
        await detailResponse.json();

      // Ignore a response from an older request.
      if (requestId !== detailsRequestRef.current) {
        return;
      }

      const detailedEmergency =
        detailData.emergency ||
        detailData.data ||
        detailData;

      /*
       * Keep backend location object exactly as returned.
       * The getLatitude/getLongitude functions above
       * will safely extract it.
       */

      setSelectedEmergency(
        detailedEmergency
      );

      // --------------------------------------------------------
      // Timeline
      // --------------------------------------------------------

      try {
        const timelineResponse =
          await fetch(
            `${API_BASE}/admin/timeline/${emergencyId}`
          );

        if (timelineResponse.ok) {
          const timelineData =
            await timelineResponse.json();

          if (requestId !== detailsRequestRef.current) {
            return;
          }

          const timelineRecords =
            Array.isArray(timelineData)
              ? timelineData
              : timelineData.timeline ||
                timelineData.events ||
                timelineData.records ||
                [];

          setSelectedTimeline(
            timelineRecords
          );
        }
      } catch (timelineError) {
        console.error(
          "Timeline error:",
          timelineError
        );

        setSelectedTimeline([]);
      }
    } catch (err) {
      if (requestId !== detailsRequestRef.current) {
        return;
      }

      console.error(
        "Emergency details error:",
        err
      );

      setDetailsError(
        err.message ||
          "Failed to load emergency details."
      );
    } finally {
      if (requestId === detailsRequestRef.current) {
        setDetailsLoading(false);
      }
    }
  };

  // ============================================================
  // SUMMARY VALUES
  // ============================================================

  const stats = useMemo(() => {
    const users =
      summary?.users?.total ??
      summary?.users_total ??
      summary?.total_users ??
      0;

    const hospitalCount =
      summary?.hospitals?.total ??
      summary?.hospitals_total ??
      summary?.total_hospitals ??
      hospitals.length;

    const ambulanceCount =
      summary?.ambulances?.total ??
      summary?.ambulances_total ??
      summary?.total_ambulances ??
      ambulances.length;

    const availableAmbulances =
      summary?.ambulances?.available ??
      summary?.available_ambulances ??
      ambulances.filter(
        (a) =>
          String(
            a.status || ""
          ).toUpperCase() ===
          "AVAILABLE"
      ).length;

    const totalEmergencies =
      summary?.emergencies?.total ??
      summary?.emergencies_total ??
      summary?.total_emergencies ??
      emergencies.length;

    const activeEmergencies =
      summary?.emergencies?.active ??
      summary?.active_emergencies ??
      emergencies.filter((e) => {
        const status =
          String(
            e.status || ""
          ).toUpperCase();

        return (
          status !==
            "AMBULANCE_ARRIVED" &&
          status !== "COMPLETED"
        );
      }).length;

    const completedEmergencies =
      summary?.emergencies?.completed ??
      summary?.completed_emergencies ??
      emergencies.filter((e) => {
        const status =
          String(
            e.status || ""
          ).toUpperCase();

        return (
          status ===
            "AMBULANCE_ARRIVED" ||
          status === "COMPLETED"
        );
      }).length;

    const criticalCases =
      emergencies.filter(
        (e) =>
          String(
            e.severity || ""
          ).toUpperCase() ===
          "CRITICAL"
      ).length;

    return {
      users,
      hospitals: hospitalCount,
      ambulances: ambulanceCount,
      availableAmbulances,
      totalEmergencies,
      activeEmergencies,
      completedEmergencies,
      criticalCases,
    };
  }, [
    summary,
    hospitals,
    ambulances,
    emergencies,
  ]);

  // ============================================================
  // STATUS HELPERS
  // ============================================================

  const getStatusClass = (status) => {
    const value =
      String(
        status || "UNKNOWN"
      ).toUpperCase();

    if (
      value === "AMBULANCE_ARRIVED"
    ) {
      return "status completed";
    }

    if (
      value === "AMBULANCE_EN_ROUTE"
    ) {
      return "status enroute";
    }

    if (
      value === "AMBULANCE_ASSIGNED"
    ) {
      return "status assigned";
    }

    if (
      value === "HOSPITAL_ACCEPTED"
    ) {
      return "status accepted";
    }

    if (value === "SEARCHING") {
      return "status searching";
    }

    if (
      value === "HOSPITAL_REJECTED"
    ) {
      return "status rejected";
    }

    return "status unknown";
  };

  const getSeverityClass = (
    severity
  ) => {
    const value =
      String(
        severity || "UNKNOWN"
      ).toUpperCase();

    if (value === "CRITICAL") {
      return "severity critical";
    }

    if (value === "HIGH") {
      return "severity high";
    }

    if (value === "MEDIUM") {
      return "severity medium";
    }

    return "severity unknown";
  };

  // ============================================================
  // SELECTED DETAILS
  // ============================================================

  const selected =
    selectedEmergency || {};

  const selectedType =
    selected.emergency_type ||
    selected.type ||
    selected.emergencyType ||
    "UNKNOWN";

  const selectedSeverity =
    selected.severity ||
    "UNKNOWN";

  const selectedStatus =
    selected.status ||
    "UNKNOWN";

  const selectedDescription =
    selected.emergency_description ||
    selected.description ||
    "No emergency description available.";

  const selectedPatient =
    selected.patient ||
    selected.user ||
    {};

  const patientName =
    selected.patient_name ||
    selected.user_name ||
    selectedPatient.full_name ||
    selectedPatient.name ||
    "Demo User";

  const patientPhone =
    selected.patient_phone ||
    selected.user_phone ||
    selectedPatient.phone ||
    "N/A";

  const hospitalName =
    selected.hospital_name ||
    selected.assigned_hospital_name ||
    selected.recommended_hospital_name ||
    selected.hospital?.name ||
    selected.assigned_hospital?.name ||
    selected.recommended_hospital?.name ||
    "Not assigned";

  const ambulanceName =
    selected.ambulance_vehicle_number ||
    selected.vehicle_number ||
    selected.assigned_ambulance_vehicle_number ||
    selected.ambulance?.vehicle_number ||
    selected.assigned_ambulance?.vehicle_number ||
    "Not assigned";

  // ============================================================
  // LOCATION
  // ============================================================

  const latitude =
    getLatitude(selected);

  const longitude =
    getLongitude(selected);

  const hasLocation =
    latitude !== null &&
    longitude !== null;

  const mapsUrl = hasLocation
    ? `https://www.google.com/maps?q=${latitude},${longitude}`
    : null;

  const aiSummary =
    selected.ai_summary ||
    selected.ai_analysis?.summary ||
    selected.aiAnalysis?.summary ||
    "No AI summary available.";

  const aiRecommendation =
    selected.ai_recommendation ||
    selected.ai_analysis?.recommendation ||
    selected.aiAnalysis?.recommendation ||
    "No AI recommendation available.";

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div className="admin-page">

      <style>{`

        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          font-family: Arial, Helvetica, sans-serif;
          background: #f1f5f9;
        }

        .admin-page {
          min-height: 100vh;
          background: #f1f5f9;
          padding: 30px;
          color: #102a43;
        }

        .admin-container {
          max-width: 1250px;
          margin: 0 auto;
        }

        .admin-header {
          background: white;
          border-radius: 18px;
          padding: 25px 30px;
          margin-bottom: 18px;
          box-shadow: 0 5px 20px rgba(0,0,0,0.07);
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .admin-title {
          margin: 0;
          font-size: 30px;
          font-weight: 800;
        }

        .admin-subtitle {
          margin-top: 5px;
          color: #64748b;
        }

        .header-actions {
          display: flex;
          gap: 10px;
          align-items: center;
        }

        .demo-badge {
          background: #ede9fe;
          color: #6d28d9;
          padding: 9px 15px;
          border-radius: 20px;
          font-weight: 700;
          font-size: 13px;
        }

        button {
          font-family: inherit;
        }

        .refresh-button {
          border: none;
          background: #2563eb;
          color: white;
          padding: 11px 18px;
          border-radius: 9px;
          cursor: pointer;
          font-weight: 700;
        }

        .refresh-button:hover {
          background: #1d4ed8;
        }

        .refresh-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .reset-button {
          border: none;
          background: #dc2626;
          color: white;
          padding: 11px 18px;
          border-radius: 9px;
          cursor: pointer;
          font-weight: 700;
        }

        .reset-button:hover {
          background: #b91c1c;
        }

        .reset-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .error-box {
          background: #fee2e2;
          color: #b91c1c;
          padding: 13px 16px;
          border-radius: 10px;
          margin-bottom: 18px;
          font-weight: 600;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 14px;
          margin-bottom: 20px;
        }

        .stat-card {
          background: white;
          border-radius: 15px;
          padding: 18px;
          min-height: 105px;
          box-shadow: 0 4px 15px rgba(0,0,0,0.06);
          border-left: 4px solid #64748b;
        }

        .stat-card.red {
          border-left-color: #ef4444;
        }

        .stat-card.green {
          border-left-color: #16a34a;
        }

        .stat-card.blue {
          border-left-color: #2563eb;
        }

        .stat-card.purple {
          border-left-color: #7c3aed;
        }

        .stat-card.orange {
          border-left-color: #f59e0b;
        }

        .stat-label {
          color: #64748b;
          font-size: 13px;
          margin-bottom: 8px;
        }

        .stat-value {
          font-size: 26px;
          font-weight: 800;
          color: #0f172a;
        }

        .tabs {
          display: flex;
          gap: 8px;
          margin-bottom: 18px;
          flex-wrap: wrap;
        }

        .tab-button {
          border: none;
          background: white;
          color: #172554;
          padding: 11px 20px;
          border-radius: 9px;
          cursor: pointer;
          font-weight: 700;
        }

        .tab-button:hover {
          background: #e2e8f0;
        }

        .tab-button.active {
          background: #111827;
          color: white;
        }

        .main-grid {
          display: grid;
          grid-template-columns: 1.25fr 0.95fr;
          gap: 18px;
        }

        .panel,
        .full-panel {
          background: white;
          border-radius: 18px;
          padding: 20px;
          box-shadow: 0 5px 20px rgba(0,0,0,0.06);
        }

        .panel-title {
          font-size: 20px;
          font-weight: 800;
          margin-bottom: 15px;
        }

        .table-wrapper {
          overflow-x: auto;
        }

        .emergency-table,
        .simple-table {
          width: 100%;
          border-collapse: collapse;
        }

        .emergency-table th,
        .simple-table th {
          text-align: left;
          padding: 12px 10px;
          background: #f8fafc;
          color: #475569;
          font-size: 13px;
          white-space: nowrap;
        }

        .emergency-table td,
        .simple-table td {
          padding: 13px 10px;
          border-bottom: 1px solid #e2e8f0;
          font-size: 13px;
          vertical-align: middle;
        }

        .emergency-row {
          cursor: pointer;
          transition: background 0.15s;
        }

        .emergency-row:hover {
          background: #eff6ff;
        }

        .emergency-row.selected {
          background: #dbeafe;
        }

        .type-text {
          font-weight: 800;
        }

        .severity,
        .status {
          display: inline-block;
          padding: 5px 8px;
          border-radius: 7px;
          font-size: 11px;
          font-weight: 800;
          white-space: nowrap;
        }

        .severity.critical {
          background: #fee2e2;
          color: #b91c1c;
        }

        .severity.high {
          background: #ffedd5;
          color: #c2410c;
        }

        .severity.medium {
          background: #fef3c7;
          color: #92400e;
        }

        .severity.unknown {
          background: #e2e8f0;
          color: #475569;
        }

        .status.completed {
          background: #dcfce7;
          color: #166534;
        }

        .status.enroute {
          background: #dbeafe;
          color: #1d4ed8;
        }

        .status.assigned {
          background: #fef3c7;
          color: #92400e;
        }

        .status.accepted {
          background: #dcfce7;
          color: #166534;
        }

        .status.searching {
          background: #fef3c7;
          color: #a16207;
        }

        .status.rejected {
          background: #fee2e2;
          color: #b91c1c;
        }

        .status.unknown {
          background: #e2e8f0;
          color: #475569;
        }

        .detail-panel {
          min-height: 500px;
        }

        .empty-details {
          min-height: 460px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: #64748b;
          text-align: center;
        }

        .empty-icon {
          font-size: 55px;
          margin-bottom: 15px;
        }

        .empty-details h2 {
          color: #475569;
          margin: 5px 0;
        }

        .detail-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 15px;
          padding-bottom: 15px;
          border-bottom: 1px solid #e2e8f0;
          margin-bottom: 15px;
        }

        .detail-type {
          font-size: 22px;
          font-weight: 800;
          margin: 0;
        }

        .detail-id {
          margin-top: 7px;
          font-size: 11px;
          color: #64748b;
          word-break: break-all;
        }

        .detail-section {
          background: #f8fafc;
          border-radius: 10px;
          padding: 15px;
          margin-bottom: 12px;
        }

        .detail-section.ai {
          background: #eef2ff;
        }

        .detail-section.green {
          background: #ecfdf5;
        }

        .detail-section.red {
          background: #fff1f2;
        }

        .section-title {
          font-weight: 800;
          margin-bottom: 10px;
          color: #172554;
        }

        .detail-line {
          margin: 7px 0;
          font-size: 13px;
        }

        .detail-line strong {
          color: #0f172a;
        }

        .location-valid {
          color: #166534;
          font-weight: 700;
        }

        .location-invalid {
          color: #b91c1c;
          font-weight: 700;
        }

        .map-button {
          display: inline-block;
          margin-top: 10px;
          background: #2563eb;
          color: white;
          text-decoration: none;
          padding: 9px 14px;
          border-radius: 8px;
          font-size: 13px;
          font-weight: 700;
        }

        .map-button:hover {
          background: #1d4ed8;
        }

        .map-preview {
          margin-top: 12px;
          border-radius: 10px;
          overflow: hidden;
          border: 1px solid #e2e8f0;
        }

        .map-preview iframe {
          width: 100%;
          height: 220px;
          border: 0;
          display: block;
        }

        .timeline-item {
          border-left: 3px solid #2563eb;
          padding: 8px 0 8px 12px;
          margin-left: 3px;
          margin-bottom: 8px;
        }

        .timeline-status {
          font-weight: 800;
          font-size: 13px;
        }

        .timeline-message {
          color: #475569;
          font-size: 12px;
          margin-top: 3px;
        }

        .timeline-date {
          color: #94a3b8;
          font-size: 11px;
          margin-top: 3px;
        }

        .loading-details {
          text-align: center;
          padding: 80px 20px;
          color: #64748b;
        }

        .detail-error {
          background: #fee2e2;
          color: #b91c1c;
          padding: 12px;
          border-radius: 8px;
          margin-bottom: 12px;
        }

        @media (max-width: 1100px) {
          .stats-grid {
            grid-template-columns: repeat(3, 1fr);
          }

          .main-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 700px) {
          .admin-page {
            padding: 15px;
          }

          .admin-header {
            flex-direction: column;
            align-items: flex-start;
            gap: 15px;
          }

          .stats-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }

      `}</style>

      <div className="admin-container">

        {/* ======================================================
            HEADER
        ====================================================== */}

        <div className="admin-header">

          <div>
            <h1 className="admin-title">
              🛠️ Admin Dashboard
            </h1>

            <div className="admin-subtitle">
              MediRescue AI system monitoring
            </div>
          </div>

          <div className="header-actions">

            <div className="demo-badge">
              🟣 DEMO MODE
            </div>

            <button
              className="refresh-button"
              onClick={loadAllData}
              disabled={loading}
            >
              🔄{" "}
              {loading
                ? "Refreshing..."
                : "Refresh"}
            </button>

            <button
              className="reset-button"
              onClick={resetEntireDemo}
              disabled={loading}
            >
              🧹 Reset Demo
            </button>

          </div>

        </div>

        {/* ======================================================
            ERROR
        ====================================================== */}

        {error && (
          <div className="error-box">
            ❌ {error}
          </div>
        )}

        {/* ======================================================
            STATISTICS
        ====================================================== */}

        <div className="stats-grid">

          <div className="stat-card">
            <div className="stat-label">
              👤 Total Users
            </div>
            <div className="stat-value">
              {stats.users}
            </div>
          </div>

          <div className="stat-card purple">
            <div className="stat-label">
              🏥 Hospitals
            </div>
            <div className="stat-value">
              {stats.hospitals}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">
              🚑 Ambulances
            </div>
            <div className="stat-value">
              {stats.ambulances}
            </div>
          </div>

          <div className="stat-card blue">
            <div className="stat-label">
              🚨 Total Emergencies
            </div>
            <div className="stat-value">
              {stats.totalEmergencies}
            </div>
          </div>

          <div className="stat-card red">
            <div className="stat-label">
              🔴 Active Emergencies
            </div>
            <div className="stat-value">
              {stats.activeEmergencies}
            </div>
          </div>

          <div className="stat-card green">
            <div className="stat-label">
              ✅ Completed
            </div>
            <div className="stat-value">
              {stats.completedEmergencies}
            </div>
          </div>

        </div>

        <div
          className="stats-grid"
          style={{
            gridTemplateColumns:
              "repeat(6, minmax(0, 1fr))",
          }}
        >

          <div className="stat-card">
            <div className="stat-label">
              🚑 Available Ambulances
            </div>
            <div className="stat-value">
              {stats.availableAmbulances}
            </div>
          </div>

          <div className="stat-card red">
            <div className="stat-label">
              ⚠️ Critical Cases
            </div>
            <div className="stat-value">
              {stats.criticalCases}
            </div>
          </div>

        </div>

        {/* ======================================================
            TABS
        ====================================================== */}

        <div className="tabs">

          <button
            className={
              activeTab === "overview"
                ? "tab-button active"
                : "tab-button"
            }
            onClick={() =>
              setActiveTab("overview")
            }
          >
            📊 Overview
          </button>

          <button
            className={
              activeTab === "emergencies"
                ? "tab-button active"
                : "tab-button"
            }
            onClick={() =>
              setActiveTab("emergencies")
            }
          >
            🚨 Emergencies
          </button>

          <button
            className={
              activeTab === "hospitals"
                ? "tab-button active"
                : "tab-button"
            }
            onClick={() =>
              setActiveTab("hospitals")
            }
          >
            🏥 Hospitals
          </button>

          <button
            className={
              activeTab === "ambulances"
                ? "tab-button active"
                : "tab-button"
            }
            onClick={() =>
              setActiveTab("ambulances")
            }
          >
            🚑 Ambulances
          </button>

        </div>

        {/* ======================================================
            OVERVIEW
        ====================================================== */}

        {activeTab === "overview" && (

          <div className="main-grid">

            {/* LEFT */}
            <div className="panel">

              <div className="panel-title">
                🚨 Emergency Overview
              </div>

              <div className="table-wrapper">

                <table className="emergency-table">

                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Severity</th>
                      <th>Status</th>
                      <th>Patient</th>
                      <th>Created</th>
                    </tr>
                  </thead>

                  <tbody>

                    {emergencies.length === 0 ? (

                      <tr>
                        <td
                          colSpan="5"
                          style={{
                            textAlign:
                              "center",
                            padding:
                              "30px",
                            color:
                              "#64748b",
                          }}
                        >
                          No emergency records found.
                        </td>
                      </tr>

                    ) : (

                      emergencies.map(
                        (emergency, index) => {

                          const id =
                            getEmergencyId(
                              emergency
                            ) ||
                            `emergency-${index}`;

                          const type =
                            emergency.emergency_type ||
                            emergency.type ||
                            "UNKNOWN";

                          const severity =
                            emergency.severity ||
                            "UNKNOWN";

                          const status =
                            emergency.status ||
                            "UNKNOWN";

                          const patient =
                            emergency.patient_name ||
                            emergency.user_name ||
                            emergency.patient?.full_name ||
                            emergency.user?.full_name ||
                            "Demo User";

                          return (
                            <tr
                              key={id}
                              className={
                                selectedEmergency?.id ===
                                id
                                  ? "emergency-row selected"
                                  : "emergency-row"
                              }
                              onClick={() =>
                                openEmergencyDetails(
                                  emergency
                                )
                              }
                            >

                              <td>
                                <span className="type-text">
                                  {String(
                                    type
                                  ).toUpperCase()}
                                </span>
                              </td>

                              <td>
                                <span
                                  className={getSeverityClass(
                                    severity
                                  )}
                                >
                                  {String(
                                    severity
                                  ).toUpperCase()}
                                </span>
                              </td>

                              <td>
                                <span
                                  className={getStatusClass(
                                    status
                                  )}
                                >
                                  {String(
                                    status
                                  ).toUpperCase()}
                                </span>
                              </td>

                              <td>
                                {patient}
                              </td>

                              <td>
                                {formatDate(
                                  emergency.created_at
                                )}
                              </td>

                            </tr>
                          );
                        }
                      )

                    )}

                  </tbody>

                </table>

              </div>

            </div>

            {/* RIGHT */}
            <div className="panel detail-panel">

              {!selectedEmergency &&
                !detailsLoading && (

                  <div className="empty-details">

                    <div className="empty-icon">
                      🏥
                    </div>

                    <h2>
                      Select an Emergency
                    </h2>

                    <p>
                      Click an emergency record
                      on the left to view its
                      complete details.
                    </p>

                  </div>
                )}

              {detailsLoading && (
                <div className="loading-details">
                  ⏳ Loading emergency details...
                </div>
              )}

              {detailsError && (
                <div className="detail-error">
                  ❌ {detailsError}
                </div>
              )}

              {selectedEmergency &&
                !detailsLoading && (

                  <div>

                    {/* DETAIL HEADER */}

                    <div className="detail-header">

                      <div>

                        <h2 className="detail-type">
                          🚨{" "}
                          {String(
                            selectedType
                          ).toUpperCase()}
                        </h2>

                        <div className="detail-id">
                          ID:{" "}
                          {safe(
                            selected.id ||
                              selected.emergency_id
                          )}
                        </div>

                      </div>

                      <div
                        className={getSeverityClass(
                          selectedSeverity
                        )}
                      >
                        {String(
                          selectedSeverity
                        ).toUpperCase()}
                      </div>

                    </div>

                    {/* STATUS */}

                    <div className="detail-section">

                      <div className="section-title">
                        📌 Emergency Status
                      </div>

                      <span
                        className={getStatusClass(
                          selectedStatus
                        )}
                      >
                        {String(
                          selectedStatus
                        ).toUpperCase()}
                      </span>

                    </div>

                    {/* PATIENT */}

                    <div className="detail-section">

                      <div className="section-title">
                        👤 Patient Information
                      </div>

                      <div className="detail-line">
                        <strong>Name:</strong>{" "}
                        {patientName}
                      </div>

                      <div className="detail-line">
                        <strong>Phone:</strong>{" "}
                        {patientPhone}
                      </div>

                    </div>

                    {/* DESCRIPTION */}

                    <div className="detail-section">

                      <div className="section-title">
                        📝 Emergency Description
                      </div>

                      <div className="detail-line">
                        {selectedDescription}
                      </div>

                    </div>

                    {/* LOCATION */}

                    <div className="detail-section">

                      <div className="section-title">
                        📍 Emergency Location
                      </div>

                      {hasLocation ? (

                        <>
                          <div className="detail-line">
                            <strong>
                              SRID:
                            </strong>{" "}
                            {safe(
                              selected.location?.srid,
                              4326
                            )}
                          </div>

                          <div className="detail-line">
                            <strong>
                              Latitude:
                            </strong>{" "}
                            {latitude}
                          </div>

                          <div className="detail-line">
                            <strong>
                              Longitude:
                            </strong>{" "}
                            {longitude}
                          </div>

                          <div className="detail-line location-valid">
                            ✅ Valid GPS coordinates
                          </div>

                          {mapsUrl && (
                            <a
                              href={mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="map-button"
                            >
                              📍 Open in Google Maps
                            </a>
                          )}

                          <div className="map-preview">
                            <iframe
                              title="Emergency Location"
                              src={`https://www.google.com/maps?q=${latitude},${longitude}&output=embed`}
                              loading="lazy"
                            />
                          </div>
                        </>

                      ) : (

                        <>
                          <div className="detail-line">
                            <strong>
                              Address:
                            </strong>{" "}
                            {safe(
                              selected.address,
                              "Demo location"
                            )}
                          </div>

                          <div className="detail-line location-invalid">
                            ⚠️ GPS location unavailable
                          </div>
                        </>

                      )}

                    </div>

                    {/* AI */}

                    <div className="detail-section ai">

                      <div className="section-title">
                        🤖 AI Emergency Analysis
                      </div>

                      <div className="detail-line">
                        <strong>
                          Type:
                        </strong>{" "}
                        {String(
                          selectedType
                        ).toUpperCase()}
                      </div>

                      <div className="detail-line">
                        <strong>
                          Severity:
                        </strong>{" "}
                        {String(
                          selectedSeverity
                        ).toUpperCase()}
                      </div>

                      <div className="detail-line">
                        <strong>
                          AI Summary:
                        </strong>{" "}
                        {aiSummary}
                      </div>

                      <div className="detail-line">
                        <strong>
                          Recommendation:
                        </strong>{" "}
                        {aiRecommendation}
                      </div>

                    </div>

                    {/* HOSPITAL */}

                    <div className="detail-section green">

                      <div className="section-title">
                        🏥 Hospital Coordination
                      </div>

                      <div className="detail-line">
                        <strong>
                          Hospital:
                        </strong>{" "}
                        {hospitalName}
                      </div>

                      <div className="detail-line">
                        <strong>
                          Recommended Hospital ID:
                        </strong>{" "}
                        {safe(
                          selected.recommended_hospital_id
                        )}
                      </div>

                      <div className="detail-line">
                        <strong>
                          Assigned Hospital ID:
                        </strong>{" "}
                        {safe(
                          selected.assigned_hospital_id
                        )}
                      </div>

                    </div>

                    {/* AMBULANCE */}

                    <div className="detail-section">

                      <div className="section-title">
                        🚑 Ambulance Coordination
                      </div>

                      <div className="detail-line">
                        <strong>
                          Ambulance:
                        </strong>{" "}
                        {ambulanceName}
                      </div>

                      <div className="detail-line">
                        <strong>
                          Ambulance ID:
                        </strong>{" "}
                        {safe(
                          selected.assigned_ambulance_id
                        )}
                      </div>

                    </div>

                    {/* TIMELINE */}

                    <div className="detail-section">

                      <div className="section-title">
                        🕐 Emergency Timeline
                      </div>

                      <div className="timeline">

                        {selectedTimeline.length ===
                        0 ? (

                          <div
                            style={{
                              color:
                                "#64748b",
                              fontSize:
                                "13px",
                            }}
                          >
                            No timeline events
                            found.
                          </div>

                        ) : (

                          selectedTimeline.map(
                            (event, index) => {

                              const eventId =
                                event.id ||
                                `${event.status}-${event.created_at}-${index}`;

                              return (

                                <div
                                  key={eventId}
                                  className="timeline-item"
                                >

                                  <div className="timeline-status">
                                    {safe(
                                      event.status,
                                      "EVENT"
                                    )}
                                  </div>

                                  <div className="timeline-message">
                                    {safe(
                                      event.message,
                                      "No message"
                                    )}
                                  </div>

                                  <div className="timeline-date">
                                    {formatDate(
                                      event.created_at
                                    )}
                                  </div>

                                </div>
                              );
                            }
                          )

                        )}

                      </div>

                    </div>

                    {/* CREATED / UPDATED */}

                    <div className="detail-section">

                      <div className="detail-line">
                        <strong>
                          Created:
                        </strong>{" "}
                        {formatDate(
                          selected.created_at
                        )}
                      </div>

                      <div className="detail-line">
                        <strong>
                          Updated:
                        </strong>{" "}
                        {formatDate(
                          selected.updated_at
                        )}
                      </div>

                    </div>

                  </div>
                )}

            </div>

          </div>
        )}

        {/* ======================================================
            EMERGENCIES TAB
        ====================================================== */}

        {activeTab === "emergencies" && (

          <div className="full-panel">

            <div className="panel-title">
              🚨 All Emergency Records
            </div>

            <div className="table-wrapper">

              <table className="emergency-table">

                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Patient</th>
                    <th>Hospital</th>
                    <th>Ambulance</th>
                    <th>Created</th>
                  </tr>
                </thead>

                <tbody>

                  {emergencies.length ===
                  0 ? (

                    <tr>
                      <td
                        colSpan="7"
                        style={{
                          textAlign:
                            "center",
                          padding:
                            "30px",
                        }}
                      >
                        No emergency records.
                      </td>
                    </tr>

                  ) : (

                    emergencies.map(
                      (emergency, index) => {

                        const id =
                          getEmergencyId(
                            emergency
                          ) ||
                          `emergency-${index}`;

                        const type =
                          emergency.emergency_type ||
                          emergency.type ||
                          "UNKNOWN";

                        const severity =
                          emergency.severity ||
                          "UNKNOWN";

                        const status =
                          emergency.status ||
                          "UNKNOWN";

                        const patient =
                          emergency.patient_name ||
                          emergency.user_name ||
                          emergency.patient?.full_name ||
                          emergency.user?.full_name ||
                          "Demo User";

                        const hospital =
                          emergency.hospital_name ||
                          emergency.assigned_hospital_name ||
                          emergency.hospital?.name ||
                          "Not assigned";

                        const ambulance =
                          emergency.ambulance_vehicle_number ||
                          emergency.vehicle_number ||
                          emergency.ambulance?.vehicle_number ||
                          "Not assigned";

                        return (

                          <tr
                            key={id}
                            className={
                              selectedEmergency?.id ===
                              id
                                ? "emergency-row selected"
                                : "emergency-row"
                            }
                            onClick={() =>
                              openEmergencyDetails(
                                emergency
                              )
                            }
                          >

                            <td>
                              <strong>
                                {String(
                                  type
                                ).toUpperCase()}
                              </strong>
                            </td>

                            <td>
                              <span
                                className={getSeverityClass(
                                  severity
                                )}
                              >
                                {String(
                                  severity
                                ).toUpperCase()}
                              </span>
                            </td>

                            <td>
                              <span
                                className={getStatusClass(
                                  status
                                )}
                              >
                                {String(
                                  status
                                ).toUpperCase()}
                              </span>
                            </td>

                            <td>
                              {patient}
                            </td>

                            <td>
                              {hospital}
                            </td>

                            <td>
                              {ambulance}
                            </td>

                            <td>
                              {formatDate(
                                emergency.created_at
                              )}
                            </td>

                          </tr>

                        );
                      }
                    )

                  )}

                </tbody>

              </table>

            </div>

          </div>
        )}

        {/* ======================================================
            HOSPITALS TAB
        ====================================================== */}

        {activeTab === "hospitals" && (

          <div className="full-panel">

            <div className="panel-title">
              🏥 Registered Hospitals
            </div>

            <div className="table-wrapper">

              <table className="simple-table">

                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Type</th>
                    <th>Phone</th>
                    <th>Rating</th>
                    <th>Emergency</th>
                    <th>Verified</th>
                  </tr>
                </thead>

                <tbody>

                  {hospitals.map(
                    (hospital, index) => (

                      <tr
                        key={
                          hospital.id ||
                          `hospital-${index}`
                        }
                      >

                        <td>
                          <strong>
                            {safe(
                              hospital.name
                            )}
                          </strong>
                        </td>

                        <td>
                          {safe(
                            hospital.hospital_type
                          )}
                        </td>

                        <td>
                          {safe(
                            hospital.phone
                          )}
                        </td>

                        <td>
                          ⭐{" "}
                          {safe(
                            hospital.rating
                          )}
                        </td>

                        <td>
                          {hospital.emergency_available
                            ? "Yes"
                            : "No"}
                        </td>

                        <td>
                          {hospital.is_verified
                            ? "Yes"
                            : "No"}
                        </td>

                      </tr>

                    )
                  )}

                </tbody>

              </table>

            </div>

          </div>
        )}

        {/* ======================================================
            AMBULANCES TAB
        ====================================================== */}

        {activeTab === "ambulances" && (

          <div className="full-panel">

            <div className="panel-title">
              🚑 Ambulance Fleet
            </div>

            <div className="table-wrapper">

              <table className="simple-table">

                <thead>
                  <tr>
                    <th>Vehicle</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Driver</th>
                    <th>Phone</th>
                    <th>Demo</th>
                  </tr>
                </thead>

                <tbody>

                  {ambulances.map(
                    (ambulance, index) => (

                      <tr
                        key={
                          ambulance.id ||
                          `ambulance-${index}`
                        }
                      >

                        <td>
                          <strong>
                            {safe(
                              ambulance.vehicle_number
                            )}
                          </strong>
                        </td>

                        <td>
                          {safe(
                            ambulance.ambulance_type,
                            "BASIC"
                          )}
                        </td>

                        <td>
                          <span
                            className={getStatusClass(
                              ambulance.status
                            )}
                          >
                            {safe(
                              ambulance.status,
                              "UNKNOWN"
                            )}
                          </span>
                        </td>

                        <td>
                          {safe(
                            ambulance.driver_name
                          )}
                        </td>

                        <td>
                          {safe(
                            ambulance.driver_phone
                          )}
                        </td>

                        <td>
                          {ambulance.is_demo
                            ? "Yes"
                            : "No"}
                        </td>

                      </tr>

                    )
                  )}

                </tbody>

              </table>

            </div>

          </div>
        )}

      </div>
    </div>
  );
}

export default AdminDashboard;