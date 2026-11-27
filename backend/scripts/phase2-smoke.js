/**
 * Lightweight Phase 2 smoke test against a running local API.
 * Usage:
 *   SMOKE_EMAIL=... SMOKE_PASSWORD=... node scripts/phase2-smoke.js
 */
require("dotenv").config();

const baseUrl = (process.env.API_BASE_URL || "http://127.0.0.1:5000").replace(
  /\/$/,
  ""
);

const fail = (message) => {
  console.error(`FAIL: ${message}`);
  process.exit(1);
};

const request = async (method, path, { token, body } = {}) => {
  const headers = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
};

const run = async () => {
  console.log(`Phase 2 smoke against ${baseUrl}`);

  const health = await request("GET", "/");
  if (health.status !== 200 || !health.data.success) {
    fail("Health check failed. Is the API running?");
  }
  console.log("OK health");

  let token = null;
  const email = process.env.SMOKE_EMAIL;
  const password = process.env.SMOKE_PASSWORD;

  if (email && password) {
    const login = await request("POST", "/api/auth/login", {
      body: { email, password },
    });

    if (login.status !== 200 || !login.data.token) {
      fail(`Login failed: ${login.data.message || login.status}`);
    }

    token = login.data.token;
    console.log("OK login");
  } else {
    const stamp = Date.now();
    const register = await request("POST", "/api/auth/register", {
      body: {
        name: "Phase2 Smoke",
        email: `phase2-smoke-${stamp}@example.com`,
        password: `SmokePass-${stamp}!`,
      },
    });

    if (register.status !== 201 || !register.data.token) {
      fail(
        `Register failed: ${register.data.message || register.status}`
      );
    }

    token = register.data.token;
    console.log("OK register (temporary smoke user)");
  }

  const productName = `Smoke Product ${Date.now()}`;
  const createProduct = await request("POST", "/api/products", {
    token,
    body: { name: productName, price: 99.5, stock: 7 },
  });

  if (createProduct.status !== 201 || !createProduct.data.product?._id) {
    fail(`Create product failed: ${createProduct.data.message}`);
  }

  const productId = createProduct.data.product._id;
  console.log("OK product create");

  const products = await request("GET", "/api/products", { token });
  if (products.status !== 200) {
    fail("List products failed");
  }
  console.log("OK product list");

  const customers = await request("GET", "/api/customers", { token });
  if (customers.status !== 200) {
    fail("List customers failed");
  }

  let customerId = customers.data.customers?.[0]?._id;

  if (!customerId) {
    const createdCustomer = await request("POST", "/api/customers", {
      token,
      body: {
        name: `Smoke Customer ${Date.now()}`,
        email: `smoke-${Date.now()}@example.com`,
      },
    });

    if (createdCustomer.status !== 201) {
      fail("Create customer failed");
    }
    customerId = createdCustomer.data.customer._id;
  }

  const quotation = await request("POST", "/api/quotations", {
    token,
    body: {
      customerId,
      status: "draft",
      items: [{ productId, quantity: 2 }],
    },
  });

  if (quotation.status !== 201) {
    fail(`Create quotation failed: ${quotation.data.message}`);
  }

  const expectedTotal = 99.5 * 2;
  if (Number(quotation.data.quotation.total) !== expectedTotal) {
    fail(
      `Quotation total expected ${expectedTotal}, got ${quotation.data.quotation.total}`
    );
  }
  console.log("OK quotation create + total");

  const leads = await request("GET", "/api/leads", { token });
  if (leads.status !== 200) {
    fail("List leads failed");
  }
  console.log("OK leads list");

  if (leads.data.leads?.[0]?._id) {
    const leadId = leads.data.leads[0]._id;
    const statusUpdate = await request(
      "PATCH",
      `/api/leads/${leadId}/status`,
      {
        token,
        body: { status: "contacted" },
      }
    );

    if (statusUpdate.status !== 200) {
      fail(`Lead status update failed: ${statusUpdate.data.message}`);
    }
    console.log("OK lead status update");
  } else {
    console.log("SKIP lead status update (no leads in DB)");
  }

  const followUp = await request("POST", "/api/follow-ups", {
    token,
    body: {
      customerId,
      scheduledAt: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
      notes: "Smoke follow-up",
    },
  });

  if (followUp.status !== 201) {
    fail(`Create follow-up failed: ${followUp.data.message}`);
  }
  console.log(
    `OK follow-up create (queued=${Boolean(followUp.data.queued)})`
  );

  const notifications = await request("GET", "/api/notifications", {
    token,
  });
  if (notifications.status !== 200) {
    fail("List notifications failed");
  }
  console.log("OK notifications list");

  const audits = await request("GET", "/api/audit-logs?limit=10", {
    token,
  });
  if (audits.status !== 200 || !Array.isArray(audits.data.logs)) {
    fail("Audit logs failed");
  }
  console.log(`OK audit logs (count=${audits.data.count})`);

  console.log("Phase 2 smoke passed");
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
