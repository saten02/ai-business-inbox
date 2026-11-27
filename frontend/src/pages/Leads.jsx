import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

const STATUSES = ["new", "contacted", "qualified", "won", "lost"];

function Leads() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  const fetchLeads = async () => {
    try {
      setError("");
      const response = await api.get("/leads");
      setLeads(response.data.leads || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load leads");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  const updateStatus = async (leadId, status) => {
    setUpdatingId(leadId);
    setError("");

    try {
      const response = await api.patch(`/leads/${leadId}/status`, {
        status,
      });

      setLeads((prev) =>
        prev.map((lead) =>
          lead._id === leadId ? response.data.lead : lead
        )
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to update lead status"
      );
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="section-card">
        <p>Loading leads...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1>Leads</h1>
        <p>Track and update sales leads</p>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="section-card">
        {leads.length === 0 ? (
          <p>No leads found.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Intent</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead._id}>
                    <td>
                      {lead.customerId?.name || "—"}
                      {lead.customerId?.email ? (
                        <div className="muted-text">
                          {lead.customerId.email}
                        </div>
                      ) : null}
                    </td>
                    <td>{lead.productId?.name || "—"}</td>
                    <td>{lead.quantity}</td>
                    <td>{lead.intent || "—"}</td>
                    <td>{lead.priority}</td>
                    <td>
                      <select
                        value={lead.status}
                        disabled={updatingId === lead._id}
                        onChange={(e) =>
                          updateStatus(lead._id, e.target.value)
                        }
                      >
                        {STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <div className="row-actions">
                        <Link
                          to={`/quotations?leadId=${lead._id}&customerId=${lead.customerId?._id || ""}&productId=${lead.productId?._id || ""}&quantity=${lead.quantity || 1}`}
                          className="link-button"
                        >
                          Quote
                        </Link>
                        <Link
                          to={`/follow-ups?leadId=${lead._id}&customerId=${lead.customerId?._id || ""}`}
                          className="link-button"
                        >
                          Follow-up
                        </Link>
                      </div>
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

export default Leads;
