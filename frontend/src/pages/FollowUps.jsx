import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../services/api";

function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function FollowUps() {
  const [searchParams] = useSearchParams();
  const [followUps, setFollowUps] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const defaultSchedule = new Date(Date.now() + 60 * 60 * 1000);

  const [form, setForm] = useState({
    leadId: searchParams.get("leadId") || "",
    customerId: searchParams.get("customerId") || "",
    scheduledAt: toLocalInputValue(defaultSchedule),
    notes: "",
  });

  const loadData = async () => {
    try {
      setError("");
      const [followRes, customersRes, leadsRes] = await Promise.all([
        api.get("/follow-ups"),
        api.get("/customers"),
        api.get("/leads"),
      ]);

      setFollowUps(followRes.data.followUps || []);
      setCustomers(customersRes.data.customers || []);
      setLeads(leadsRes.data.leads || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load follow-ups"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      await api.post("/follow-ups", {
        leadId: form.leadId || undefined,
        customerId: form.customerId || undefined,
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        notes: form.notes,
      });

      setForm((prev) => ({
        ...prev,
        notes: "",
        scheduledAt: toLocalInputValue(
          new Date(Date.now() + 60 * 60 * 1000)
        ),
      }));
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to schedule follow-up"
      );
    } finally {
      setSaving(false);
    }
  };

  const cancelFollowUp = async (id) => {
    try {
      setError("");
      await api.patch(`/follow-ups/${id}/cancel`);
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to cancel follow-up"
      );
    }
  };

  if (loading) {
    return (
      <div className="section-card">
        <p>Loading follow-ups...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1>Follow-ups</h1>
        <p>Schedule reminders for leads and customers</p>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="section-card">
        <h2 className="section-title">Schedule follow-up</h2>

        <form className="stack-form" onSubmit={handleSubmit}>
          <div className="form-row">
            <label>
              Lead (optional)
              <select
                value={form.leadId}
                onChange={(e) => {
                  const leadId = e.target.value;
                  const lead = leads.find((item) => item._id === leadId);
                  setForm((prev) => ({
                    ...prev,
                    leadId,
                    customerId:
                      lead?.customerId?._id ||
                      lead?.customerId ||
                      prev.customerId,
                  }));
                }}
              >
                <option value="">Select lead</option>
                {leads.map((lead) => (
                  <option key={lead._id} value={lead._id}>
                    {lead.customerId?.name || "Lead"} — {lead.status}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Customer (optional)
              <select
                value={form.customerId}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    customerId: e.target.value,
                  }))
                }
              >
                <option value="">Select customer</option>
                {customers.map((customer) => (
                  <option key={customer._id} value={customer._id}>
                    {customer.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            Scheduled at
            <input
              type="datetime-local"
              value={form.scheduledAt}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  scheduledAt: e.target.value,
                }))
              }
              required
            />
          </label>

          <label>
            Notes
            <input
              type="text"
              value={form.notes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Call about quotation"
            />
          </label>

          <div className="form-actions">
            <button type="submit" className="ai-button" disabled={saving}>
              {saving ? "Scheduling..." : "Schedule follow-up"}
            </button>
          </div>
        </form>
      </div>

      <div className="section-card">
        {followUps.length === 0 ? (
          <p>No follow-ups scheduled.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Customer</th>
                  <th>Lead</th>
                  <th>Status</th>
                  <th>Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {followUps.map((item) => (
                  <tr key={item._id}>
                    <td>
                      {item.scheduledAt
                        ? new Date(item.scheduledAt).toLocaleString()
                        : "—"}
                    </td>
                    <td>{item.customerId?.name || "—"}</td>
                    <td>
                      {item.leadId
                        ? item.leadId.status || item.leadId._id
                        : "—"}
                    </td>
                    <td>{item.status}</td>
                    <td>{item.notes || "—"}</td>
                    <td>
                      {["pending", "processing"].includes(item.status) ? (
                        <button
                          type="button"
                          className="link-button danger-text"
                          onClick={() => cancelFollowUp(item._id)}
                        >
                          Cancel
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default FollowUps;
