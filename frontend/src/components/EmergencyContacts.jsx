import React, { useEffect, useState } from "react";

const API_BASE_URL = "http://127.0.0.1:8000";

export default function EmergencyContacts() {
  const [contacts, setContacts] = useState([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relationship, setRelationship] = useState("");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // -----------------------------------------
  // LOAD CONTACTS
  // -----------------------------------------
  const loadContacts = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_BASE_URL}/emergency-contacts`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Failed to load emergency contacts."
        );
      }

      setContacts(data.contacts || []);
    } catch (err) {
      console.error("Load contacts error:", err);
      setError(err.message || "Unable to load contacts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContacts();
  }, []);

  // -----------------------------------------
  // ADD CONTACT
  // -----------------------------------------
  const addContact = async (event) => {
    event.preventDefault();

    setMessage("");
    setError("");

    if (!name.trim()) {
      setError("Please enter the contact name.");
      return;
    }

    if (!phone.trim()) {
      setError("Please enter the contact phone number.");
      return;
    }

    try {
      setSaving(true);

      const response = await fetch(
        `${API_BASE_URL}/emergency-contacts`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: name.trim(),
            phone: phone.trim(),
            relationship: relationship.trim() || null,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Failed to add emergency contact."
        );
      }

      setContacts((previous) => [
        ...previous,
        data.contact,
      ]);

      setName("");
      setPhone("");
      setRelationship("");

      setMessage("Emergency contact added successfully.");
    } catch (err) {
      console.error("Add contact error:", err);
      setError(err.message || "Unable to add contact.");
    } finally {
      setSaving(false);
    }
  };

  // -----------------------------------------
  // DELETE CONTACT
  // -----------------------------------------
  const deleteContact = async (contactId) => {
    setMessage("");
    setError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/emergency-contacts/${contactId}`,
        {
          method: "DELETE",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Failed to delete contact."
        );
      }

      setContacts((previous) =>
        previous.filter(
          (contact) => contact.id !== contactId
        )
      );

      setMessage("Emergency contact removed.");
    } catch (err) {
      console.error("Delete contact error:", err);
      setError(err.message || "Unable to delete contact.");
    }
  };

  return (
    <div
      style={{
        background: "#ffffff",
        borderRadius: "16px",
        padding: "24px",
        marginTop: "20px",
        boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
        border: "1px solid #e5e7eb",
      }}
    >
      {/* HEADER */}
      <div style={{ marginBottom: "20px" }}>
        <h2
          style={{
            margin: 0,
            color: "#172554",
            fontSize: "24px",
          }}
        >
          👨‍👩‍👧 Emergency Contacts
        </h2>

        <p
          style={{
            marginTop: "8px",
            color: "#64748b",
            fontSize: "14px",
          }}
        >
          Add family members or trusted people who should be
          associated with an emergency alert.
        </p>
      </div>

      {/* SUCCESS MESSAGE */}
      {message && (
        <div
          style={{
            background: "#dcfce7",
            color: "#166534",
            border: "1px solid #86efac",
            borderRadius: "10px",
            padding: "12px",
            marginBottom: "16px",
          }}
        >
          ✅ {message}
        </div>
      )}

      {/* ERROR MESSAGE */}
      {error && (
        <div
          style={{
            background: "#fee2e2",
            color: "#991b1b",
            border: "1px solid #fca5a5",
            borderRadius: "10px",
            padding: "12px",
            marginBottom: "16px",
          }}
        >
          ❌ {error}
        </div>
      )}

      {/* ADD CONTACT FORM */}
      <form onSubmit={addContact}>
        <div style={{ marginBottom: "14px" }}>
          <label
            style={{
              display: "block",
              fontWeight: "600",
              marginBottom: "6px",
              color: "#334155",
            }}
          >
            Contact Name
          </label>

          <input
            type="text"
            placeholder="Example: Father"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={inputStyle}
          />
        </div>

        <div style={{ marginBottom: "14px" }}>
          <label
            style={{
              display: "block",
              fontWeight: "600",
              marginBottom: "6px",
              color: "#334155",
            }}
          >
            Phone Number
          </label>

          <input
            type="tel"
            placeholder="Example: 9876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            style={inputStyle}
          />
        </div>

        <div style={{ marginBottom: "18px" }}>
          <label
            style={{
              display: "block",
              fontWeight: "600",
              marginBottom: "6px",
              color: "#334155",
            }}
          >
            Relationship
          </label>

          <input
            type="text"
            placeholder="Example: Father / Mother / Friend"
            value={relationship}
            onChange={(e) =>
              setRelationship(e.target.value)
            }
            style={inputStyle}
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          style={{
            width: "100%",
            padding: "13px",
            border: "none",
            borderRadius: "10px",
            background: saving ? "#94a3b8" : "#16a34a",
            color: "white",
            fontSize: "16px",
            fontWeight: "700",
            cursor: saving ? "not-allowed" : "pointer",
          }}
        >
          {saving ? "Adding..." : "➕ Add Emergency Contact"}
        </button>
      </form>

      {/* CONTACT LIST */}
      <div style={{ marginTop: "28px" }}>
        <h3
          style={{
            color: "#172554",
            marginBottom: "14px",
          }}
        >
          Saved Contacts
        </h3>

        {loading ? (
          <p style={{ color: "#64748b" }}>
            Loading contacts...
          </p>
        ) : contacts.length === 0 ? (
          <div
            style={{
              padding: "20px",
              textAlign: "center",
              background: "#f8fafc",
              borderRadius: "10px",
              color: "#64748b",
            }}
          >
            No emergency contacts added yet.
          </div>
        ) : (
          <div>
            {contacts.map((contact) => (
              <div
                key={contact.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                  padding: "15px",
                  marginBottom: "10px",
                  background: "#f8fafc",
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                }}
              >
                <div>
                  <div
                    style={{
                      fontWeight: "700",
                      color: "#1e293b",
                      fontSize: "16px",
                    }}
                  >
                    👤 {contact.name}
                  </div>

                  <div
                    style={{
                      color: "#475569",
                      marginTop: "4px",
                    }}
                  >
                    📞 {contact.phone}
                  </div>

                  {contact.relationship && (
                    <div
                      style={{
                        color: "#64748b",
                        fontSize: "13px",
                        marginTop: "3px",
                      }}
                    >
                      Relationship: {contact.relationship}
                    </div>
                  )}
                </div>

                <button
                  onClick={() =>
                    deleteContact(contact.id)
                  }
                  style={{
                    border: "none",
                    borderRadius: "8px",
                    padding: "9px 12px",
                    background: "#fee2e2",
                    color: "#b91c1c",
                    fontWeight: "600",
                    cursor: "pointer",
                  }}
                >
                  🗑️ Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* DEMO NOTICE */}
      <div
        style={{
          marginTop: "20px",
          padding: "12px",
          background: "#fff7ed",
          border: "1px solid #fed7aa",
          borderRadius: "10px",
          color: "#9a3412",
          fontSize: "13px",
        }}
      >
        🚑 <strong>Demo Mode:</strong> Emergency contacts are
        stored in the MediRescue database. Actual SMS,
        WhatsApp, or phone calls are not sent yet.
      </div>
    </div>
  );
}

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  border: "1px solid #cbd5e1",
  borderRadius: "9px",
  fontSize: "15px",
  outline: "none",
};