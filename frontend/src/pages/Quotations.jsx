import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../services/api";

function Quotations() {
  const [searchParams] = useSearchParams();
  const [quotations, setQuotations] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [customerId, setCustomerId] = useState(
    searchParams.get("customerId") || ""
  );
  const [leadId, setLeadId] = useState(searchParams.get("leadId") || "");
  const [status, setStatus] = useState("draft");
  const [items, setItems] = useState([
    {
      productId: searchParams.get("productId") || "",
      quantity: searchParams.get("quantity") || "1",
    },
  ]);

  const loadData = async () => {
    try {
      setError("");
      const [quotesRes, customersRes, productsRes] = await Promise.all([
        api.get("/quotations"),
        api.get("/customers"),
        api.get("/products"),
      ]);

      setQuotations(quotesRes.data.quotations || []);
      setCustomers(customersRes.data.customers || []);
      setProducts(productsRes.data.products || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load quotations"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const estimatedTotal = useMemo(() => {
    return items.reduce((sum, item) => {
      const product = products.find((p) => p._id === item.productId);
      const qty = Number(item.quantity) || 0;
      if (!product || qty < 1) return sum;
      return sum + product.price * qty;
    }, 0);
  }, [items, products]);

  const updateItem = (index, field, value) => {
    setItems((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  };

  const addItem = () => {
    setItems((prev) => [...prev, { productId: "", quantity: "1" }]);
  };

  const removeItem = (index) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      await api.post("/quotations", {
        customerId,
        leadId: leadId || undefined,
        status,
        items: items.map((item) => ({
          productId: item.productId,
          quantity: Number(item.quantity),
        })),
      });

      setLeadId("");
      setItems([{ productId: "", quantity: "1" }]);
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to create quotation"
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="section-card">
        <p>Loading quotations...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1>Quotations</h1>
        <p>Generate quotes with price snapshots</p>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="section-card">
        <h2 className="section-title">Create quotation</h2>

        <form className="stack-form" onSubmit={handleSubmit}>
          <div className="form-row">
            <label>
              Customer
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                required
              >
                <option value="">Select customer</option>
                {customers.map((customer) => (
                  <option key={customer._id} value={customer._id}>
                    {customer.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="draft">draft</option>
                <option value="sent">sent</option>
                <option value="accepted">accepted</option>
                <option value="rejected">rejected</option>
              </select>
            </label>
          </div>

          <label>
            Lead ID (optional)
            <input
              type="text"
              value={leadId}
              onChange={(e) => setLeadId(e.target.value)}
              placeholder="Linked lead id"
            />
          </label>

          <div className="quote-items">
            {items.map((item, index) => (
              <div className="form-row" key={`item-${index}`}>
                <label>
                  Product
                  <select
                    value={item.productId}
                    onChange={(e) =>
                      updateItem(index, "productId", e.target.value)
                    }
                    required
                  >
                    <option value="">Select product</option>
                    {products.map((product) => (
                      <option key={product._id} value={product._id}>
                        {product.name} ({Number(product.price).toFixed(2)})
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Qty
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={item.quantity}
                    onChange={(e) =>
                      updateItem(index, "quantity", e.target.value)
                    }
                    required
                  />
                </label>

                {items.length > 1 && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => removeItem(index)}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="form-actions">
            <button type="button" className="secondary-button" onClick={addItem}>
              Add product
            </button>
            <span className="muted-text">
              Estimated total: {estimatedTotal.toFixed(2)}
            </span>
            <button type="submit" className="ai-button" disabled={saving}>
              {saving ? "Saving..." : "Create quotation"}
            </button>
          </div>
        </form>
      </div>

      <div className="section-card">
        {quotations.length === 0 ? (
          <p>No quotations yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {quotations.map((quote) => (
                  <tr key={quote._id}>
                    <td>{quote.customerId?.name || "—"}</td>
                    <td>
                      {(quote.items || [])
                        .map(
                          (item) =>
                            `${item.name} x${item.quantity}`
                        )
                        .join(", ")}
                    </td>
                    <td>{Number(quote.total).toFixed(2)}</td>
                    <td>{quote.status}</td>
                    <td>
                      {quote.createdAt
                        ? new Date(quote.createdAt).toLocaleString()
                        : "—"}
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

export default Quotations;
