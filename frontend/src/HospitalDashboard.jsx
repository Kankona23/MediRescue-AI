import React, { useEffect, useMemo, useRef, useState } from "react";



// const API_BASE = "https://forbes-shakespeare-consistently-photos.trycloudflare.com";
import API_BASE from "./config";



const ACTIVE_STATUSES = [

  "SEARCHING",

  "HOSPITAL_ACCEPTED",

  "AMBULANCE_ASSIGNED",

  "AMBULANCE_EN_ROUTE",

];



const COMPLETED_STATUSES = [

  "AMBULANCE_ARRIVED",

  "HOSPITAL_REJECTED",

];



// ============================================================

// HELPERS

// ============================================================



function getEmergencyId(emergency) {

  if (!emergency) return null;



  return (

    emergency.id ||

    emergency.emergency_id ||

    emergency.request_id ||

    emergency.emergencyRequestId ||

    emergency.emergency?.id ||

    emergency.emergency?.emergency_id ||

    null

  );

}



function getEmergencyType(emergency) {

  return (

    emergency?.emergency_type ||

    emergency?.emergencyType ||

    emergency?.type ||

    emergency?.emergency?.emergency_type ||

    "GENERAL EMERGENCY"

  );

}



function getSeverity(emergency) {

  return (

    emergency?.severity ||

    emergency?.emergency?.severity ||

    "UNKNOWN"

  );

}



function getStatus(emergency) {

  return (

    emergency?.status ||

    emergency?.emergency_status ||

    emergency?.emergency?.status ||

    "UNKNOWN"

  );

}



function getDescription(emergency) {

  return (

    emergency?.emergency_description ||

    emergency?.description ||

    emergency?.emergency?.emergency_description ||

    "No description provided."

  );

}



function formatDate(value) {

  if (!value) return "N/A";



  try {

    return new Date(value).toLocaleString();

  } catch {

    return String(value);

  }

}



function statusColor(status) {

  switch (status) {

    case "SEARCHING":

      return "#f59e0b";



    case "HOSPITAL_ACCEPTED":

      return "#2563eb";



    case "AMBULANCE_ASSIGNED":

      return "#7c3aed";



    case "AMBULANCE_EN_ROUTE":

      return "#0891b2";



    case "AMBULANCE_ARRIVED":

      return "#16a34a";



    case "HOSPITAL_REJECTED":

      return "#dc2626";



    default:

      return "#64748b";

  }

}



function statusLabel(status) {

  switch (status) {

    case "SEARCHING":

      return "Searching Hospital";



    case "HOSPITAL_ACCEPTED":

      return "Hospital Accepted";



    case "AMBULANCE_ASSIGNED":

      return "Ambulance Assigned";



    case "AMBULANCE_EN_ROUTE":

      return "Ambulance En Route";



    case "AMBULANCE_ARRIVED":

      return "Ambulance Arrived";



    case "HOSPITAL_REJECTED":

      return "Hospital Rejected";



    default:

      return status || "Unknown";

  }

}



function severityColor(severity) {

  switch (severity) {

    case "CRITICAL":

      return "#dc2626";



    case "HIGH":

      return "#ea580c";



    case "MEDIUM":

      return "#f59e0b";



    case "LOW":

      return "#16a34a";



    default:

      return "#64748b";

  }

}



// ============================================================

// COMPONENT

// ============================================================



export default function HospitalDashboard() {

  const [emergencies, setEmergencies] = useState([]);



  const [selectedEmergency, setSelectedEmergency] =

    useState(null);



  const [selectedId, setSelectedId] = useState(null);



  const selectedIdRef = useRef(null);



  const [loading, setLoading] = useState(true);



  const [actionLoading, setActionLoading] =

    useState(false);



  const [message, setMessage] = useState("");



  const [error, setError] = useState("");



  const [showCompleted, setShowCompleted] =

    useState(false);



  // ============================================================

  // LOAD EMERGENCIES

  // ============================================================



  const loadEmergencies = async (firstLoad = false) => {

    try {

      if (firstLoad) {

        setLoading(true);

      }



      const response = await fetch(

        `${API_BASE}/hospital/emergencies`

      );



      const data = await response

        .json()

        .catch(() => ({}));



      console.log(

        "Hospital emergencies API response:",

        data

      );



      if (!response.ok) {

        throw new Error(

          data?.detail ||

            "Failed to load hospital emergencies."

        );

      }



      /*

       \* Backend can return:

       \*

       \* {

       \*   emergencies: [...]

       \* }

       \*

       \* or

       \*

       \* [...]

       */



      let list = [];



      if (Array.isArray(data)) {

        list = data;

      } else if (

        Array.isArray(data?.emergencies)

      ) {

        list = data.emergencies;

      } else if (

        Array.isArray(data?.data)

      ) {

        list = data.data;

      } else if (

        data?.emergency

      ) {

        list = [data.emergency];

      }



      const sorted = [...list].sort(

        (a, b) =>

          new Date(

            b?.created_at || 0

          ) -

          new Date(

            a?.created_at || 0

          )

      );



      console.log(

        "Normalized hospital emergencies:",

        sorted

      );



      setEmergencies(sorted);



      // Keep currently selected emergency.

      if (selectedIdRef.current) {

        const updated = sorted.find(

          (item) => {

            const id =

              getEmergencyId(item);



            return (

              id &&

              String(id) ===

                String(

                  selectedIdRef.current

                )

            );

          }

        );



        if (updated) {

          setSelectedEmergency(

            (previous) => ({

              ...(previous || {}),

              ...updated,

            })

          );

        }

      }



      return sorted;

    } catch (err) {

      console.error(

        "Hospital emergency loading error:",

        err

      );



      setError(

        err.message ||

          "Unable to load hospital emergencies."

      );



      return [];

    } finally {

      if (firstLoad) {

        setLoading(false);

      }

    }

  };



  // ============================================================

  // LOAD COMPLETE DETAILS

  // ============================================================



  const loadEmergencyDetails = async (

    emergencyId

  ) => {

    if (!emergencyId) {

      return;

    }



    try {

      const response = await fetch(

        `${API_BASE}/hospital/emergencies/${emergencyId}`

      );



      const data = await response

        .json()

        .catch(() => ({}));



      console.log(

        "Emergency details response:",

        data

      );



      if (!response.ok) {

        throw new Error(

          data?.detail ||

            "Failed to load emergency details."

        );

      }



      const detail =

        data?.emergency ||

        data?.data ||

        data;



      const merged = {

        ...(detail || {}),



        id: emergencyId,



        patient:

          data?.patient ||

          detail?.patient ||

          null,



        user:

          data?.user ||

          detail?.user ||

          null,



        timeline:

          data?.timeline ||

          detail?.timeline ||

          [],



        recommended_hospital:

          data?.recommended_hospital ||

          detail?.recommended_hospital ||

          null,

      };



      setSelectedEmergency(

        (previous) => ({

          ...(previous || {}),

          ...merged,

          id: emergencyId,

        })

      );

    } catch (err) {

      /*

       \* IMPORTANT:

       \*

       \* Do not remove the emergency from

       \* the right panel if detail loading

       \* fails.

       \*

       \* The list information is already

       \* sufficient to show the emergency.

       */



      console.error(

        "Emergency detail loading error:",

        err

      );

    }

  };



  // ============================================================

  // SELECT EMERGENCY

  // ============================================================



  const selectEmergency = (

    emergency

  ) => {

    console.log(

      "================================"

    );



    console.log(

      "CARD CLICKED"

    );



    console.log(

      "Emergency object:",

      emergency

    );



    const emergencyId =

      getEmergencyId(emergency);



    console.log(

      "Detected Emergency ID:",

      emergencyId

    );



    console.log(

      "================================"

    );



    if (!emergencyId) {

      setError(

        "Emergency ID could not be found in the hospital response. Check the browser console."

      );



      return;

    }



    const idString =

      String(emergencyId);



    selectedIdRef.current =

      idString;



    setSelectedId(idString);



    setMessage("");



    setError("");



    /*

     \* IMPORTANT:

     \*

     \* Immediately display the emergency

     \* from the list.

     \*

     \* We do NOT wait for another API.

     */



    setSelectedEmergency({

      ...emergency,

      id: emergencyId,

      timeline:

        emergency.timeline || [],

    });



    /*

     \* Load additional information

     \* afterward.

     */



    loadEmergencyDetails(

      emergencyId

    );

  };



  // ============================================================

  // INITIAL LOAD + AUTO REFRESH

  // ============================================================



  useEffect(() => {

    let alive = true;



    const initialLoad =

      async () => {

        const list =

          await loadEmergencies(

            true

          );



        if (!alive) {

          return;

        }



        /*

         \* Automatically select newest

         \* active emergency only when

         \* nothing is already selected.

         */



        if (

          !selectedIdRef.current

        ) {

          const newestActive =

            list.find((item) =>

              ACTIVE_STATUSES.includes(

                getStatus(item)

              )

            );



          if (newestActive) {

            selectEmergency(

              newestActive

            );

          }

        }

      };



    initialLoad();



    const interval =

      setInterval(() => {

        if (alive) {

          loadEmergencies(false);

        }

      }, 5000);



    return () => {

      alive = false;

      clearInterval(

        interval

      );

    };

  }, []);



    // ============================================================
  // ACCEPT + AUTOMATIC REAL AMBULANCE ASSIGNMENT
  // ============================================================

  
const acceptEmergency = async () => {
  const emergencyId = getEmergencyId(selectedEmergency);

  if (!emergencyId) {
    setError("Emergency ID is missing. Select an emergency again.");
    return;
  }

  try {
    setActionLoading(true);
    setMessage("");
    setError("");

    // The backend accepts the emergency and assigns the demo
    // ambulance when one is available. Do not search for a
    // real ambulance or call the assignment endpoint a second time.
    const response = await fetch(
      `${API_BASE}/hospital/emergencies/${emergencyId}/accept`,
      { method: "POST" }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data?.detail || "Failed to accept emergency.");
    }

    setMessage(
      data?.ambulance_vehicle_number
        ? `Emergency accepted. Ambulance ${data.ambulance_vehicle_number} assigned.`
        : data?.assigned_ambulance_id
        ? "Emergency accepted and ambulance assigned."
        : data?.message || "Emergency accepted successfully."
    );

    // Refresh the list and the selected emergency details.
    const list = await loadEmergencies(false);

    const updated = list.find(
      (item) => String(getEmergencyId(item)) === String(emergencyId)
    );

    
if (updated) {
  setSelectedEmergency((previous) => ({
    ...(previous || {}),
    ...updated,
    id: emergencyId,
  }));
} else {
  // Preserve the selected emergency if it disappears
  // from the active list after acceptance.
  setSelectedEmergency((previous) => ({
    ...(previous || {}),
    id: emergencyId,
    status: "AMBULANCE_ASSIGNED",
  }));
}

selectedIdRef.current = String(emergencyId);
setSelectedId(String(emergencyId));

await loadEmergencyDetails(emergencyId);

  } catch (err) {
    console.error("Hospital acceptance error:", err);
    setError(err?.message || "Unable to accept emergency.");
  } finally {
    setActionLoading(false);
  }
};




  

  // ============================================================



  const rejectEmergency =

    async () => {

      const emergencyId =

        getEmergencyId(

          selectedEmergency

        );



      if (!emergencyId) {

        setError(

          "Emergency ID is missing."

        );



        return;

      }



      const confirmed =

        window.confirm(

          "Are you sure you want to reject this emergency?"

        );



      if (!confirmed) {

        return;

      }



      try {

        setActionLoading(true);



        setMessage("");



        setError("");



        const response =

          await fetch(

            `${API_BASE}/hospital/emergencies/${emergencyId}/reject`,

            {

              method: "POST",

              headers: {

                "Content-Type":

                  "application/json",

              },

            }

          );



        const data =

          await response

            .json()

            .catch(

              () => ({})

            );



        if (!response.ok) {

          throw new Error(

            data?.detail ||

              "Failed to reject emergency."

          );

        }



        setMessage(

          "Emergency rejected successfully."

        );



        await loadEmergencies(

          false

        );



        await loadEmergencyDetails(

          emergencyId

        );

      } catch (err) {

        console.error(err);



        setError(

          err.message ||

            "Unable to reject emergency."

        );

      } finally {

        setActionLoading(

          false

        );

      }

    };



  // ============================================================

  // RESET DEMO

  // ============================================================



  const resetDemo = async () => {

    const confirmed =

      window.confirm(

        "Reset the complete MediRescue demo?\n\n" +

          "This will:\n" +

          "• Clear emergency records\n" +

          "• Reset MR-DEMO-01\n" +

          "• Make the ambulance AVAILABLE\n" +

          "• Clear the saved browser emergency\n\n" +

          "Continue?"

      );



    if (!confirmed) {

      return;

    }



    try {

      setActionLoading(true);



      setMessage("");



      setError("");



      // Reset emergency records.



      const emergencyResponse =

        await fetch(

          `${API_BASE}/emergency/reset-demo`,

          {

            method: "POST",

          }

        );



      const emergencyData =

        await emergencyResponse

          .json()

          .catch(

            () => ({})

          );



      if (

        !emergencyResponse.ok

      ) {

        throw new Error(

          emergencyData?.detail ||

            "Failed to reset emergency data."

        );

      }



      // Reset demo ambulance.



      const ambulanceResponse =

        await fetch(

          `${API_BASE}/ambulance/reset-demo/MR-DEMO-01`,

          {

            method: "POST",

          }

        );



      const ambulanceData =

        await ambulanceResponse

          .json()

          .catch(

            () => ({})

          );



      if (

        !ambulanceResponse.ok

      ) {

        throw new Error(

          ambulanceData?.detail ||

            "Emergency reset succeeded, but ambulance reset failed."

        );

      }



      localStorage.removeItem(

        "medirescue_emergency"

      );



      selectedIdRef.current =

        null;



      setSelectedId(null);



      setSelectedEmergency(

        null

      );



      setEmergencies([]);



      setMessage(

        "Complete demo reset successful. Emergency data cleared, MR-DEMO-01 is AVAILABLE, and the old browser emergency was removed."

      );

    } catch (err) {

      console.error(err);



      setError(

        err.message ||

          "Demo reset failed."

      );

    } finally {

      setActionLoading(

        false

      );

    }

  };



  // ============================================================

  // REFRESH

  // ============================================================



  const handleRefresh =

    async () => {

      setMessage("");



      setError("");



      const list =

        await loadEmergencies(

          false

        );



      if (

        selectedIdRef.current

      ) {

        const stillExists =

          list.some(

            (item) => {

              const id =

                getEmergencyId(

                  item

                );



              return (

                id &&

                String(id) ===

                  String(

                    selectedIdRef.current

                  )

              );

            }

          );



        if (stillExists) {

          await loadEmergencyDetails(

            selectedIdRef.current

          );

        }

      }

    };



  // ============================================================

  // COUNTS

  // ============================================================



  const displayedEmergencies =

    useMemo(() => {

      if (showCompleted) {

        return emergencies;

      }



      return emergencies.filter(

        (item) =>

          ACTIVE_STATUSES.includes(

            getStatus(item)

          )

      );

    }, [

      emergencies,

      showCompleted,

    ]);



  const activeCount =

    emergencies.filter(

      (item) =>

        ACTIVE_STATUSES.includes(

          getStatus(item)

        )

    ).length;



  const completedCount =

    emergencies.filter(

      (item) =>

        COMPLETED_STATUSES.includes(

          getStatus(item)

        )

    ).length;



  // ============================================================

  // RENDER

  // ============================================================



  return (

    <div

      style={{

        minHeight:

          "100vh",

        background:

          "#f1f5f9",

        padding:

          "28px",

        boxSizing:

          "border-box",

        color:

          "#0f172a",

        fontFamily:

          "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",

      }}

    >

      <div

        style={{

          maxWidth:

            "1500px",

          margin:

            "0 auto",

        }}

      >

        {/* ====================================================

            HEADER

        ==================================================== */}



        <div

          style={{

            background:

              "#ffffff",

            borderRadius:

              "18px",

            padding:

              "24px 28px",

            marginBottom:

              "20px",

            boxShadow:

              "0 10px 30px rgba(15, 23, 42, 0.07)",

            display:

              "flex",

            justifyContent:

              "space-between",

            alignItems:

              "center",

            gap:

              "20px",

            flexWrap:

              "wrap",

          }}

        >

          <div>

            <h1

              style={{

                margin:

                  0,

                fontSize:

                  "30px",

                fontWeight:

                  "800",

              }}

            >

              🏥 Hospital

              Dashboard

            </h1>



            <p

              style={{

                margin:

                  "8px 0 0",

                color:

                  "#64748b",

              }}

            >

              MediRescue AI —

              Emergency

              Coordination

              Center

            </p>

          </div>



          <div

            style={{

              display:

                "flex",

              gap:

                "10px",

              alignItems:

                "center",

              flexWrap:

                "wrap",

            }}

          >

            <span

              style={{

                background:

                  "#dcfce7",

                color:

                  "#166534",

                padding:

                  "10px 15px",

                borderRadius:

                  "999px",

                fontWeight:

                  "800",

                fontSize:

                  "13px",

              }}

            >

              🟢 DEMO MODE

            </span>



            <button

              type="button"

              onClick={

                handleRefresh

              }

              disabled={

                actionLoading

              }

              style={{

                border:

                  "none",

                background:

                  "#2563eb",

                color:

                  "#ffffff",

                padding:

                  "11px 17px",

                borderRadius:

                  "10px",

                cursor:

                  "pointer",

                fontWeight:

                  "700",

              }}

            >

              🔄 Refresh

            </button>



            <button

              type="button"

              onClick={() =>

                setShowCompleted(

                  (value) =>

                    !value

                )

              }

              style={{

                border:

                  "1px solid #cbd5e1",

                background:

                  "#ffffff",

                color:

                  "#334155",

                padding:

                  "11px 17px",

                borderRadius:

                  "10px",

                cursor:

                  "pointer",

                fontWeight:

                  "700",

              }}

            >

              {showCompleted

                ? "Hide Completed"

                : "Show Completed"}

            </button>



            <button

              type="button"

              onClick={

                resetDemo

              }

              disabled={

                actionLoading

              }

              style={{

                border:

                  "none",

                background:

                  "#dc2626",

                color:

                  "#ffffff",

                padding:

                  "11px 17px",

                borderRadius:

                  "10px",

                cursor:

                  "pointer",

                fontWeight:

                  "800",

              }}

            >

              🧹 Reset Demo

            </button>

          </div>

        </div>



        {/* ====================================================

            MESSAGE

        ==================================================== */}



        {message && (

          <div

            style={{

              background:

                "#dcfce7",

              border:

                "1px solid #86efac",

              color:

                "#166534",

              padding:

                "14px 18px",

              borderRadius:

                "12px",

              marginBottom:

                "18px",

              fontWeight:

                "600",

            }}

          >

            ✅ {message}

          </div>

        )}



        {error && (

          <div

            style={{

              background:

                "#fee2e2",

              border:

                "1px solid #fca5a5",

              color:

                "#991b1b",

              padding:

                "14px 18px",

              borderRadius:

                "12px",

              marginBottom:

                "18px",

              fontWeight:

                "600",

            }}

          >

            ❌ {error}

          </div>

        )}



        {/* ====================================================

            STATS

        ==================================================== */}



        <div

          style={{

            display:

              "grid",

            gridTemplateColumns:

              "repeat(auto-fit, minmax(210px, 1fr))",

            gap:

              "16px",

            marginBottom:

              "20px",

          }}

        >

          <StatCard

            title="Active Emergencies"

            value={

              activeCount

            }

            color="#dc2626"

          />



          <StatCard

            title="Completed"

            value={

              completedCount

            }

            color="#16a34a"

          />



          <StatCard

            title="Total Records"

            value={

              emergencies.length

            }

            color="#2563eb"

          />



          <div

            style={{

              background:

                "#ffffff",

              borderRadius:

                "16px",

              padding:

                "22px",

            }}

          >

            <div

              style={{

                color:

                  "#64748b",

              }}

            >

              Hospital

            </div>



            <div

              style={{

                fontSize:

                  "18px",

                fontWeight:

                  "800",

                marginTop:

                  "8px",

              }}

            >

              ABC Hospital

            </div>



            <div

              style={{

                fontSize:

                  "12px",

                color:

                  "#64748b",

                marginTop:

                  "3px",

              }}

            >

              MediRescue

              Demo Hospital

            </div>

          </div>

        </div>



        {/* ====================================================

            MAIN CONTENT

        ==================================================== */}



        <div

          style={{

            display:

              "grid",

            gridTemplateColumns:

              "minmax(300px, 0.75fr) minmax(450px, 1.6fr)",

            gap:

              "20px",

            alignItems:

              "start",

          }}

        >

          {/* ==================================================

              LEFT PANEL

          ================================================== */}



          <div

            style={{

              background:

                "#ffffff",

              borderRadius:

                "18px",

              padding:

                "20px",

              boxShadow:

                "0 10px 30px rgba(15, 23, 42, 0.07)",

            }}

          >

            <div

              style={{

                display:

                  "flex",

                justifyContent:

                  "space-between",

                alignItems:

                  "center",

                marginBottom:

                  "15px",

              }}

            >

              <h2

                style={{

                  margin:

                    0,

                  fontSize:

                    "19px",

                }}

              >

                🚨 Emergency

                Requests

              </h2>



              <span

                style={{

                  background:

                    "#eff6ff",

                  color:

                    "#2563eb",

                  padding:

                    "7px 10px",

                  borderRadius:

                    "999px",

                  fontSize:

                    "11px",

                  fontWeight:

                    "800",

                }}

              >

                Auto refresh:

                5s

              </span>

            </div>



            {loading ? (

              <div

                style={{

                  padding:

                    "40px 20px",

                  textAlign:

                    "center",

                  color:

                    "#64748b",

                }}

              >

                Loading

                emergencies...

              </div>

            ) : displayedEmergencies.length ===

              0 ? (

              <div

                style={{

                  padding:

                    "45px 20px",

                  textAlign:

                    "center",

                  background:

                    "#f8fafc",

                  borderRadius:

                    "14px",

                }}

              >

                <div

                  style={{

                    fontSize:

                      "44px",

                  }}

                >

                  ✅

                </div>



                <div

                  style={{

                    fontWeight:

                      "800",

                    marginTop:

                      "10px",

                  }}

                >

                  No emergencies

                </div>



                <div

                  style={{

                    color:

                      "#64748b",

                    fontSize:

                      "13px",

                    marginTop:

                      "5px",

                  }}

                >

                  Waiting for

                  a new

                  emergency

                  request.

                </div>

              </div>

            ) : (

              <div

                style={{

                  display:

                    "flex",

                  flexDirection:

                    "column",

                  gap:

                    "12px",

                }}

              >

                {displayedEmergencies.map(

                  (

                    emergency,

                    index

                  ) => {

                    /*

                     \* NEVER hide an emergency just

                     \* because one ID property is

                     \* different.

                     */



                    const emergencyId =

                      getEmergencyId(

                        emergency

                      );



                    const safeKey =

                      emergencyId

                        ? String(

                            emergencyId

                          )

                        : `emergency-${index}`;



                    const selected =

                      emergencyId &&

                      selectedId &&

                      String(

                        emergencyId

                      ) ===

                        String(

                          selectedId

                        );



                    return (

                      <button

                        key={

                          safeKey

                        }

                        type="button"

                        onClick={() =>

                          selectEmergency(

                            emergency

                          )

                        }

                        style={{

                          width:

                            "100%",

                          display:

                            "block",

                          textAlign:

                            "left",

                          border:

                            selected

                              ? "3px solid #2563eb"

                              : "1px solid #cbd5e1",

                          background:

                            selected

                              ? "#eff6ff"

                              : "#ffffff",

                          borderRadius:

                            "14px",

                          padding:

                            "16px",

                          cursor:

                            "pointer",

                          boxSizing:

                            "border-box",

                          fontFamily:

                            "inherit",

                          color:

                            "#0f172a",

                          outline:

                            "none",

                          appearance:

                            "none",

                          WebkitAppearance:

                            "none",

                        }}

                      >

                        {/* CARD HEADER */}



                        <div

                          style={{

                            display:

                              "flex",

                            justifyContent:

                              "space-between",

                            alignItems:

                              "flex-start",

                            gap:

                              "10px",

                          }}

                        >

                          <div>

                            <div

                              style={{

                                fontWeight:

                                  "800",

                                marginBottom:

                                  "7px",

                              }}

                            >

                              🚨 Emergency

                            </div>



                            <div

                              style={{

                                fontSize:

                                  "11px",

                                color:

                                  "#64748b",

                                wordBreak:

                                  "break-all",

                              }}

                            >

                              ID:{" "}

                              {emergencyId ||

                                "ID available in details"}

                            </div>

                          </div>



                          <span

                            style={{

                              background:

                                severityColor(

                                  getSeverity(

                                    emergency

                                  )

                                ),

                              color:

                                "#ffffff",

                              padding:

                                "5px 8px",

                              borderRadius:

                                "7px",

                              fontSize:

                                "10px",

                              fontWeight:

                                "800",

                            }}

                          >

                            {getSeverity(

                              emergency

                            )}

                          </span>

                        </div>



                        {/* TYPE */}



                        <div

                          style={{

                            marginTop:

                              "12px",

                            fontWeight:

                              "700",

                            color:

                              "#334155",

                            fontSize:

                              "16px",

                          }}

                        >

                          {getEmergencyType(

                            emergency

                          )}

                        </div>



                        {/* STATUS */}



                        <div

                          style={{

                            display:

                              "inline-block",

                            marginTop:

                              "9px",

                            background: `${statusColor(

                              getStatus(

                                emergency

                              )

                            )}18`,

                            color:

                              statusColor(

                                getStatus(

                                  emergency

                                )

                              ),

                            padding:

                              "5px 8px",

                            borderRadius:

                              "7px",

                            fontSize:

                              "11px",

                            fontWeight:

                              "800",

                          }}

                        >

                          {statusLabel(

                            getStatus(

                              emergency

                            )

                          )}

                        </div>



                        {/* DATE */}



                        <div

                          style={{

                            marginTop:

                              "10px",

                            fontSize:

                              "11px",

                            color:

                              "#94a3b8",

                          }}

                        >

                          {formatDate(

                            emergency.created_at

                          )}

                        </div>



                        {/* DESCRIPTION PREVIEW */}



                        <div

                          style={{

                            marginTop:

                              "8px",

                            color:

                              "#475569",

                            fontSize:

                              "12px",

                            lineHeight:

                              "1.4",

                          }}

                        >

                          {getDescription(

                            emergency

                          )}

                        </div>



                        {/* CLICK */}



                        <div

                          style={{

                            marginTop:

                              "10px",

                            color:

                              "#2563eb",

                            fontSize:

                              "12px",

                            fontWeight:

                              "800",

                          }}

                        >

                          {selected

                            ? "✓ Selected — details shown on the right"

                            : "Click to view details →"}

                        </div>

                      </button>

                    );

                  }

                )}

              </div>

            )}

          </div>



          {/* ==================================================

              RIGHT PANEL

          ================================================== */}



          <div

            style={{

              background:

                "#ffffff",

              borderRadius:

                "18px",

              padding:

                "24px",

              minHeight:

                "500px",

              boxShadow:

                "0 10px 30px rgba(15, 23, 42, 0.07)",

            }}

          >

            {!selectedEmergency ? (

              <div

                style={{

                  minHeight:

                    "500px",

                  display:

                    "flex",

                  justifyContent:

                    "center",

                  alignItems:

                    "center",

                  textAlign:

                    "center",

                  color:

                    "#64748b",

                }}

              >

                <div>

                  <div

                    style={{

                      fontSize:

                        "60px",

                    }}

                  >

                    🏥

                  </div>



                  <h2

                    style={{

                      color:

                        "#334155",

                    }}

                  >

                    Select an

                    Emergency

                  </h2>



                  <p>

                    Click an

                    emergency

                    card on the

                    left to view

                    its details.

                  </p>

                </div>

              </div>

            ) : (

              <EmergencyDetails

                emergency={

                  selectedEmergency

                }

                actionLoading={

                  actionLoading

                }

                onAccept={

                  acceptEmergency

                }

                onReject={

                  rejectEmergency

                }

              />

            )}

          </div>

        </div>

      </div>

    </div>

  );

}



// ============================================================

// STAT CARD

// ============================================================



function StatCard({

  title,

  value,

  color,

}) {

  return (

    <div

      style={{

        background:

          "#ffffff",

        borderRadius:

          "16px",

        padding:

          "22px",

      }}

    >

      <div

        style={{

          color:

            "#64748b",

        }}

      >

        {title}

      </div>



      <div

        style={{

          fontSize:

            "32px",

          fontWeight:

            "800",

          color,

          marginTop:

            "8px",

        }}

      >

        {value}

      </div>

    </div>

  );

}



// ============================================================

// EMERGENCY DETAILS

// ============================================================



function EmergencyDetails({

  emergency,

  actionLoading,

  onAccept,

  onReject,

}) {

  const severity =

    getSeverity(

      emergency

    );



  const status =

    getStatus(

      emergency

    );



  const type =

    getEmergencyType(

      emergency

    );



  const description =

    getDescription(

      emergency

    );



  return (

    <div>

      {/* HEADER */}



      <div

        style={{

          display:

            "flex",

          justifyContent:

            "space-between",

          gap:

            "15px",

          flexWrap:

            "wrap",

          borderBottom:

            "1px solid #e2e8f0",

          paddingBottom:

            "18px",

        }}

      >

        <div>

          <div

            style={{

              color:

                "#64748b",

              fontSize:

                "12px",

            }}

          >

            Emergency ID

          </div>



          <div

            style={{

              fontSize:

                "12px",

              fontWeight:

                "700",

              wordBreak:

                "break-all",

              marginTop:

                "5px",

            }}

          >

            {getEmergencyId(

              emergency

            ) || "N/A"}

          </div>



          <h2

            style={{

              margin:

                "12px 0 0",

            }}

          >

            🚨 {type}

          </h2>

        </div>



        <div

          style={{

            display:

              "flex",

            flexDirection:

              "column",

            gap:

              "8px",

            alignItems:

              "flex-end",

          }}

        >

          <span

            style={{

              background:

                severityColor(

                  severity

                ),

              color:

                "#ffffff",

              padding:

                "7px 11px",

              borderRadius:

                "8px",

              fontWeight:

                "800",

              fontSize:

                "12px",

            }}

          >

            {severity}

          </span>



          <span

            style={{

              background: `${statusColor(

                status

              )}18`,

              color:

                statusColor(

                  status

                ),

              padding:

                "7px 11px",

              borderRadius:

                "8px",

              fontWeight:

                "800",

              fontSize:

                "12px",

            }}

          >

            {statusLabel(

              status

            )}

          </span>

        </div>

      </div>



      {/* PATIENT */}



      <DetailSection

        title="👤 Patient Information"

      >

        <p>

          <strong>

            Name:

          </strong>{" "}

          {emergency.patient

            ?.full_name ||

            emergency.user

              ?.full_name ||

            emergency.patient_name ||

            "Demo User"}

        </p>



        <p>

          <strong>

            Phone:

          </strong>{" "}

          {emergency.patient

            ?.phone ||

            emergency.user

              ?.phone ||

            emergency.patient_phone ||

            "N/A"}

        </p>

      </DetailSection>



      {/* DESCRIPTION */}



      <DetailSection

        title="📝 Emergency Description"

      >

        <p

          style={{

            lineHeight:

              "1.6",

            marginBottom:

              0,

          }}

        >

          {description}

        </p>

      </DetailSection>



      {/* LOCATION */}



      <DetailSection

        title="📍 Location"

      >

        <p>

          <strong>

            Address:

          </strong>{" "}

          {emergency.address ||

            "Demo location"}

        </p>



        <p>

          <strong>

            Latitude:

          </strong>{" "}

          {emergency.latitude ??

            emergency.location

              ?.latitude ??

            "N/A"}

        </p>



        <p>

          <strong>

            Longitude:

          </strong>{" "}

          {emergency.longitude ??

            emergency.location

              ?.longitude ??

            "N/A"}

        </p>

      </DetailSection>



      {/* AI */}



      <div

        style={{

          marginTop:

            "16px",

          background:

            "#eef2ff",

          borderRadius:

            "12px",

          padding:

            "16px",

        }}

      >

        <h3

          style={{

            marginTop:

              0,

          }}

        >

          🤖 AI Emergency

          Analysis

        </h3>



        <p>

          <strong>

            Type:

          </strong>{" "}

          {type}

        </p>



        <p>

          <strong>

            Severity:

          </strong>{" "}

          {severity}

        </p>



        <p>

          <strong>

            AI Summary:

          </strong>{" "}

          {emergency.ai_summary ||

            emergency.ai_analysis

              ?.summary ||

            "AI summary not available."}

        </p>



        <p>

          <strong>

            Recommendation:

          </strong>{" "}

          {emergency.ai_recommendation ||

            emergency.ai_analysis

              ?.recommendation ||

            "AI recommendation not available."}

        </p>

      </div>



      {/* HOSPITAL */}



      <div

        style={{

          marginTop:

            "16px",

          background:

            "#ecfdf5",

          borderRadius:

            "12px",

          padding:

            "16px",

        }}

      >

        <h3

          style={{

            marginTop:

              0,

          }}

        >

          🏥 Hospital

          Coordination

        </h3>



        <p>

          <strong>

            Hospital:

          </strong>{" "}

          ABC Hospital -

          MediRescue Demo

        </p>



        <p>

          <strong>

            Recommended

            Hospital ID:

          </strong>{" "}

          {emergency.recommended_hospital_id ||

            emergency

              .recommended_hospital

              ?.id ||

            "N/A"}

        </p>

      </div>



      {/* TIMELINE */}



      {Array.isArray(

        emergency.timeline

      ) &&

        emergency.timeline.length >

          0 && (

          <div

            style={{

              marginTop:

                "16px",

              background:

                "#f8fafc",

              borderRadius:

                "12px",

              padding:

                "16px",

            }}

          >

            <h3

              style={{

                marginTop:

                  0,

              }}

            >

              🕒 Emergency

              Timeline

            </h3>



            <div

              style={{

                display:

                  "flex",

                flexDirection:

                  "column",

                gap:

                  "12px",

              }}

            >

              {emergency.timeline.map(

                (

                  event,

                  index

                ) => (

                  <div

                    key={

                      event.id ||

                      `${event.status || "event"}-${event.created_at || "time"}-${index}`

                    }

                    style={{

                      borderLeft:

                        "3px solid #2563eb",

                      paddingLeft:

                        "12px",

                    }}

                  >

                    <div

                      style={{

                        fontWeight:

                          "800",

                      }}

                    >

                      {

                        event.status

                      }

                    </div>



                    <div

                      style={{

                        color:

                          "#475569",

                        fontSize:

                          "13px",

                      }}

                    >

                      {

                        event.message

                      }

                    </div>



                    <div

                      style={{

                        color:

                          "#94a3b8",

                        fontSize:

                          "11px",

                        marginTop:

                          "3px",

                      }}

                    >

                      {formatDate(

                        event.created_at

                      )}

                    </div>

                  </div>

                )

              )}

            </div>

          </div>

        )}



      {/* ACCEPT / REJECT */}



      {status ===

        "SEARCHING" && (

        <div

          style={{

            display:

              "flex",

            gap:

              "12px",

            marginTop:

              "20px",

            flexWrap:

              "wrap",

          }}

        >

          <button

            type="button"

            onClick={

              onAccept

            }

            disabled={

              actionLoading

            }

            style={{

              flex:

                1,

              minWidth:

                "200px",

              border:

                "none",

              background:

                "#16a34a",

              color:

                "#ffffff",

              padding:

                "14px",

              borderRadius:

                "10px",

              cursor:

                actionLoading

                  ? "not-allowed"

                  : "pointer",

              fontWeight:

                "800",

              opacity:

                actionLoading

                  ? 0.6

                  : 1,

            }}

          >

            {actionLoading

              ? "Processing..."

              : "✅ Accept Emergency"}

          </button>



          <button

            type="button"

            onClick={

              onReject

            }

            disabled={

              actionLoading

            }

            style={{

              flex:

                1,

              minWidth:

                "200px",

              border:

                "none",

              background:

                "#dc2626",

              color:

                "#ffffff",

              padding:

                "14px",

              borderRadius:

                "10px",

              cursor:

                actionLoading

                  ? "not-allowed"

                  : "pointer",

              fontWeight:

                "800",

              opacity:

                actionLoading

                  ? 0.6

                  : 1,

            }}

          >

            ❌ Reject Emergency

          </button>

        </div>

      )}



      {/* ACCEPTED */}



      {status ===

        "HOSPITAL_ACCEPTED" && (

        <div

          style={{

            marginTop:

              "20px",

            background:

              "#dbeafe",

            color:

              "#1e40af",

            padding:

              "16px",

            borderRadius:

              "12px",

            fontWeight:

              "700",

          }}

        >

          ✅ Emergency

          accepted.

          <br />



          <span

            style={{

              fontWeight:

                "500",

              fontSize:

                "13px",

            }}

          >

            Proceed to the

            Ambulance

            Dashboard to

            assign the

            demo ambulance.

          </span>

        </div>

      )}



      {/* AMBULANCE ASSIGNED */}



      {status ===

        "AMBULANCE_ASSIGNED" && (

        <div

          style={{

            marginTop:

              "20px",

            background:

              "#ede9fe",

            color:

              "#5b21b6",

            padding:

              "16px",

            borderRadius:

              "12px",

            fontWeight:

              "700",

          }}

        >

          🚑 Ambulance

          assigned

          successfully.

        </div>

      )}



      {/* EN ROUTE */}



      {status ===

        "AMBULANCE_EN_ROUTE" && (

        <div

          style={{

            marginTop:

              "20px",

            background:

              "#cffafe",

            color:

              "#155e75",

            padding:

              "16px",

            borderRadius:

              "12px",

            fontWeight:

              "700",

          }}

        >

          🚑 Ambulance

          is currently

          en route.

        </div>

      )}



      {/* ARRIVED */}



      {status ===

        "AMBULANCE_ARRIVED" && (

        <div

          style={{

            marginTop:

              "20px",

            background:

              "#dcfce7",

            color:

              "#166534",

            padding:

              "16px",

            borderRadius:

              "12px",

            fontWeight:

              "700",

          }}

        >

          🏁 Ambulance

          has arrived.

        </div>

      )}



      {/* REJECTED */}



      {status ===

        "HOSPITAL_REJECTED" && (

        <div

          style={{

            marginTop:

              "20px",

            background:

              "#fee2e2",

            color:

              "#991b1b",

            padding:

              "16px",

            borderRadius:

              "12px",

            fontWeight:

              "700",

          }}

        >

          ❌ Hospital

          rejected this

          emergency.

        </div>

      )}

    </div>

  );

}



// ============================================================

// DETAIL SECTION

// ============================================================



function DetailSection({

  title,

  children,

}) {

  return (

    <section

      style={{

        marginTop:

          "16px",

        background:

          "#f8fafc",

        borderRadius:

          "12px",

        padding:

          "16px",

      }}

    >

      <h3

        style={{

          marginTop:

            0,

        }}

      >

        {title}

      </h3>



      {children}

    </section>

  );

}