import type {
  ChatMessage,
  ChatOptions,
  ChatResponse,
  LlmClient,
} from "./llm-client.js";

// ---------------------------------------------------------------------------
// Mock LLM client — smart pest-control-aware responses for dev / demo
// ---------------------------------------------------------------------------

/** Normalise text for keyword matching. */
function norm(s: string): string {
  return s.toLowerCase().trim();
}

function has(q: string, ...keywords: string[]): boolean {
  return keywords.some((k) => q.includes(k));
}

const ONTOLOGIES_URL = "http://localhost:8080/api/v2/ontologies";

class OntologyDataUnavailable extends Error {}

async function fetchObjects(
  objectType: string,
  ontologyRid?: string,
): Promise<Record<string, unknown>[]> {
  const signal = AbortSignal.timeout(5000);
  try {
    let rid = ontologyRid;
    if (!rid) {
      const response = await fetch(ONTOLOGIES_URL, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { data } = (await response.json()) as { data: Array<{ rid: string }> };
      rid = data[0]?.rid;
    }
    if (!rid) throw new Error("No ontology is available");

    const objects: Record<string, unknown>[] = [];
    let pageToken: string | undefined;
    do {
      const response = await fetch(
        `${ONTOLOGIES_URL}/${encodeURIComponent(rid)}/objectSets/loadObjects`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ objectSet: { type: "base", objectType }, pageToken }),
          signal,
        },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const page = (await response.json()) as {
        data: Array<{ properties: Record<string, unknown> }>;
        nextPageToken?: string;
      };
      objects.push(...page.data.map(({ properties }) => properties));
      pageToken = page.nextPageToken;
    } while (pageToken);
    return objects;
  } catch (cause) {
    throw new OntologyDataUnavailable(
      `Could not load ${objectType} records from the ontology.`,
      { cause },
    );
  }
}

// ---------------------------------------------------------------------------
// Smart response generator
// ---------------------------------------------------------------------------

function formatRupiah(amount: number): string {
  return "Rp " + amount.toLocaleString("id-ID");
}

function mdTable(headers: string[], rows: string[][]): string {
  const sep = headers.map(() => "---");
  const lines = [
    "| " + headers.join(" | ") + " |",
    "| " + sep.join(" | ") + " |",
    ...rows.map((r) => "| " + r.join(" | ") + " |"),
  ];
  return lines.join("\n");
}

async function generateSmartResponse(
  userMessage: string,
  ontologyRid?: string,
): Promise<string> {
  const q = norm(userMessage);

  // --- Greeting ---
  if (/\b(hello|hi|halo|hey|selamat)\b/.test(q)) {
    return (
      "Hello! I'm your **Pest Control AI Assistant**. I have access to your ontology data including:\n\n" +
      "- **Customers** - client information and contracts\n" +
      "- **Technicians** - field staff profiles and ratings\n" +
      "- **Service Jobs** - scheduled and completed pest control jobs\n" +
      "- **Treatment Products** - inventory and stock levels\n" +
      "- **Vehicles** - fleet management and assignments\n" +
      "- **Invoices** - billing and payment tracking\n" +
      "- **Schedules** - daily technician scheduling\n\n" +
      "What would you like to know?"
    );
  }

  // --- Help ---
  if (has(q, "help", "bantuan", "what can", "bisa apa")) {
    return (
      "I can help you with the following:\n\n" +
      "**Customers**\n" +
      "- How many customers do we have?\n" +
      "- Show all customers\n" +
      "- Which customers are in Jakarta?\n\n" +
      "**Technicians**\n" +
      "- List all technicians\n" +
      "- Who is our best-rated technician?\n\n" +
      "**Service Jobs**\n" +
      "- Show pending/incomplete jobs\n" +
      "- What jobs are completed?\n" +
      "- Today's schedule\n\n" +
      "**Revenue & Products**\n" +
      "- Total revenue\n" +
      "- Low stock products\n" +
      "- Show all products\n\n" +
      "**Fleet & Vehicles**\n" +
      "- Show all vehicles\n" +
      "- Which vehicles are available?\n\n" +
      "**Overview**\n" +
      "- Give me a summary / dashboard overview"
    );
  }

  // --- Customer count ---
  const asksForActiveCustomers = has(q, "how many active customer", "active customer count");
  if (asksForActiveCustomers || has(q, "how many customer", "customer count", "jumlah customer", "berapa customer", "total customer")) {
    const customers = await fetchObjects("Customer", ontologyRid);
    if (customers.length === 0) return "There are no customers in this ontology.";
    const active = customers.filter((c) => norm(String(c.status ?? "")) === "active");
    if (asksForActiveCustomers) return `There are **${active.length} active customers** in this ontology.`;
    return (
      `There are **${customers.length} customers** in the system:\n\n` +
      `- **${active.length}** active\n` +
      `- **${customers.length - active.length}** inactive\n\n` +
      `Active customer rate: **${((active.length / customers.length) * 100).toFixed(0)}%**`
    );
  }

  // --- Show customers ---
  if (has(q, "show customer", "list customer", "all customer", "tampilkan customer", "daftar customer", "semua customer")) {
    const customers = await fetchObjects("Customer", ontologyRid);
    const table = mdTable(
      ["ID", "Name", "Status", "City", "Monthly Rate"],
      customers.map((c: any) => [
        c.customerId ?? "-",
        c.name ?? "-",
        c.status ?? "-",
        c.city ?? c.address ?? "-",
        c.monthlyRate != null ? formatRupiah(c.monthlyRate) : "-",
      ]),
    );
    return `Here are all **${customers.length} customers**:\n\n${table}`;
  }

  // --- Technicians ---
  if (has(q, "technician", "teknisi", "tech list", "field staff")) {
    const techs = await fetchObjects("Technician", ontologyRid);

    if (techs.length === 0) return "There are no technicians in this ontology.";

    // Best technician
    if (has(q, "best", "top", "terbaik", "highest", "rating")) {
      const sorted = [...techs].sort((a: any, b: any) => (b.rating ?? 0) - (a.rating ?? 0));
      const best: any = sorted[0];
      const table = mdTable(
        ["#", "Name", "Rating", "Specialization", "Status"],
        sorted.slice(0, 5).map((t: any, i) => [
          String(i + 1),
          t.name ?? "-",
          t.rating != null ? String(t.rating) : "-",
          t.specialization ?? "-",
          t.status ?? "-",
        ]),
      );
      return (
        `The **top-rated technician** is **${best.name}** with a stored rating of **${best.rating}** ` +
        `(specialization: ${best.specialization ?? "General"}).\n\n` +
        `**Top Technicians:**\n\n${table}`
      );
    }

    // List all
    const table = mdTable(
      ["ID", "Name", "Status", "Rating", "Specialization"],
      techs.map((t: any) => [
        t.technicianId ?? "-",
        t.name ?? "-",
        t.status ?? "-",
        t.rating != null ? String(t.rating) : "-",
        t.specialization ?? "-",
      ]),
    );
    return `Here are all **${techs.length} technicians**:\n\n${table}`;
  }

  // --- Pending / incomplete jobs ---
  if (has(q, "pending", "incomplete", "belum selesai", "in progress", "open job", "active job", "scheduled")) {
    const jobs = await fetchObjects("ServiceJob", ontologyRid);
    const pending = jobs.filter(
      (j: any) => norm(j.status ?? "") !== "completed" && norm(j.status ?? "") !== "cancelled",
    );
    if (pending.length === 0) return "All jobs are completed! No pending jobs found.";
    const table = mdTable(
      ["Job ID", "Customer", "Technician", "Date", "Pest Type", "Priority", "Status"],
      pending.map((j: any) => [
        j.jobId ?? "-",
        j.customerName ?? j.customerId ?? "-",
        j.technicianName ?? j.technicianId ?? "-",
        j.scheduledDate ?? "-",
        j.pestType ?? "-",
        j.priority ?? "-",
        j.status ?? "-",
      ]),
    );
    return `There are **${pending.length} pending jobs**:\n\n${table}`;
  }

  // --- Completed jobs ---
  if (has(q, "completed", "selesai", "finished", "done job")) {
    const jobs = await fetchObjects("ServiceJob", ontologyRid);
    const completed = jobs.filter((j: any) => norm(j.status ?? "") === "completed");
    if (completed.length === 0) return "No completed jobs found yet.";
    const table = mdTable(
      ["Job ID", "Customer", "Technician", "Date", "Pest", "Rating", "Amount"],
      completed.map((j: any) => [
        j.jobId ?? "-",
        j.customerName ?? j.customerId ?? "-",
        j.technicianName ?? j.technicianId ?? "-",
        j.scheduledDate ?? "-",
        j.pestType ?? "-",
        j.customerRating != null ? String(j.customerRating) : "-",
        j.amountCharged != null ? formatRupiah(j.amountCharged) : "-",
      ]),
    );
    return `There are **${completed.length} completed jobs**:\n\n${table}`;
  }

  // --- All jobs ---
  if (has(q, "show job", "list job", "all job", "tampilkan job", "semua job", "service job")) {
    const jobs = await fetchObjects("ServiceJob", ontologyRid);
    const table = mdTable(
      ["Job ID", "Customer", "Technician", "Date", "Pest", "Priority", "Status", "Amount"],
      jobs.map((j: any) => [
        j.jobId ?? "-",
        j.customerName ?? j.customerId ?? "-",
        j.technicianName ?? j.technicianId ?? "-",
        j.scheduledDate ?? "-",
        j.pestType ?? "-",
        j.priority ?? "-",
        j.status ?? "-",
        j.amountCharged != null ? formatRupiah(j.amountCharged) : "-",
      ]),
    );
    return `Here are all **${jobs.length} service jobs**:\n\n${table}`;
  }

  // --- Revenue ---
  if (has(q, "revenue", "pendapatan", "income", "omset", "earnings", "total amount")) {
    const jobs = await fetchObjects("ServiceJob", ontologyRid);
    const completed = jobs.filter((j: any) => norm(j.status ?? "") === "completed");
    const total = completed.reduce((sum: number, j: any) => sum + (j.amountCharged ?? 0), 0);
    const avg = completed.length > 0 ? Math.round(total / completed.length) : 0;
    const completionRate = jobs.length > 0 ? (completed.length / jobs.length) * 100 : 0;
    return (
      `**Revenue Summary:**\n\n` +
      `- Total revenue from **${completed.length} completed jobs**: **${formatRupiah(total)}**\n` +
      `- Average per job: **${formatRupiah(avg)}**\n` +
      `- Total jobs in system: **${jobs.length}**\n` +
      `- Completion rate: **${completionRate.toFixed(0)}%**`
    );
  }

  // --- Low stock ---
  if (has(q, "low stock", "stok rendah", "restock", "out of stock", "stok menipis", "stock")) {
    const products = await fetchObjects("TreatmentProduct", ontologyRid);
    if (products.length === 0) return "There are no products in this ontology.";
    const low = products.filter((p: any) => (p.stockQty ?? 0) < (p.minStockLevel ?? Infinity));
    if (low.length === 0) return "All products have sufficient stock levels. No restocking needed.";
    const table = mdTable(
      ["ID", "Product", "Current Stock", "Min Required", "Unit", "Category"],
      low.map((p: any) => [
        p.productId ?? "-",
        p.name ?? "-",
        String(p.stockQty ?? 0),
        String(p.minStockLevel ?? "-"),
        p.unit ?? "-",
        p.category ?? "-",
      ]),
    );
    return (
      `**Warning:** There are **${low.length} products** below minimum stock levels:\n\n${table}\n\n` +
      `These items should be reordered soon to avoid service disruptions.`
    );
  }

  // --- Vehicles ---
  if (has(q, "vehicle", "kendaraan", "fleet", "car", "van", "truck", "motorcycle", "plate")) {
    const vehicles = await fetchObjects("Vehicle", ontologyRid);
    const available = vehicles.filter((v: any) => norm(v.status ?? "") === "available");
    const inUse = vehicles.filter((v: any) => norm(v.status ?? "") === "in-use");
    const maintenance = vehicles.filter((v: any) => norm(v.status ?? "") === "maintenance");
    const table = mdTable(
      ["ID", "Plate", "Type", "Status", "Assigned To", "Mileage (km)"],
      vehicles.map((v: any) => [
        v.vehicleId ?? "-",
        v.plateNumber ?? "-",
        v.type ?? "-",
        v.status ?? "-",
        v.assignedTo ?? "—",
        v.mileage != null ? v.mileage.toLocaleString("id-ID") : "-",
      ]),
    );
    return (
      `**Fleet Overview:** ${vehicles.length} vehicles\n\n` +
      `- **${available.length}** available\n` +
      `- **${inUse.length}** in use\n` +
      `- **${maintenance.length}** in maintenance\n\n` +
      table
    );
  }

  // --- Products ---
  if (has(q, "product", "produk", "treatment", "inventory", "chemical")) {
    const products = await fetchObjects("TreatmentProduct", ontologyRid);
    const table = mdTable(
      ["ID", "Product", "Stock", "Min Stock", "Unit", "Category", "Supplier"],
      products.map((p: any) => [
        p.productId ?? "-",
        p.name ?? "-",
        String(p.stockQty ?? 0),
        String(p.minStockLevel ?? "-"),
        p.unit ?? "-",
        p.category ?? "-",
        p.supplier ?? "-",
      ]),
    );
    return `Here are all **${products.length} treatment products**:\n\n${table}`;
  }

  // --- Today's schedule ---
  if (has(q, "today", "hari ini", "schedule today", "jadwal")) {
    const jobs = await fetchObjects("ServiceJob", ontologyRid);
    const today = new Date().toISOString().slice(0, 10);
    const todayJobs = jobs.filter((j: any) => j.scheduledDate === today);
    if (todayJobs.length === 0) return `No jobs scheduled for today (${today}).`;
    const table = mdTable(
      ["Job ID", "Customer", "Technician", "Pest Type", "Priority", "Status"],
      todayJobs.map((j: any) => [
        j.jobId ?? "-",
        j.customerName ?? j.customerId ?? "-",
        j.technicianName ?? j.technicianId ?? "-",
        j.pestType ?? "-",
        j.priority ?? "-",
        j.status ?? "-",
      ]),
    );
    return `**Today's Schedule (${today}):** ${todayJobs.length} jobs\n\n${table}`;
  }

  // --- Summary / overview ---
  if (has(q, "summary", "overview", "ringkasan", "dashboard", "stats", "statistik")) {
    const [customers, technicians, jobs, products, vehicles] = await Promise.all([
      fetchObjects("Customer", ontologyRid),
      fetchObjects("Technician", ontologyRid),
      fetchObjects("ServiceJob", ontologyRid),
      fetchObjects("TreatmentProduct", ontologyRid),
      fetchObjects("Vehicle", ontologyRid),
    ]);

    const activeCustomers = customers.filter((c: any) => norm(c.status ?? "") === "active").length;
    const availableTechs = technicians.filter((t: any) => norm(t.status ?? "") === "available").length;
    const completedJobs = jobs.filter((j: any) => norm(j.status ?? "") === "completed");
    const totalRevenue = completedJobs.reduce((sum: number, j: any) => sum + (j.amountCharged ?? 0), 0);
    const lowStock = products.filter((p: any) => (p.stockQty ?? 0) < (p.minStockLevel ?? Infinity)).length;
    const availableVehicles = vehicles.filter((v: any) => norm(v.status ?? "") === "available").length;

    return (
      `**Pest Control System Overview:**\n\n` +
      `| Metric | Value |\n| --- | --- |\n` +
      `| Customers | ${customers.length} total (${activeCustomers} active) |\n` +
      `| Technicians | ${technicians.length} total (${availableTechs} available) |\n` +
      `| Service Jobs | ${jobs.length} total (${completedJobs.length} completed) |\n` +
      `| Total Revenue | ${formatRupiah(totalRevenue)} |\n` +
      `| Products | ${products.length} total (${lowStock} low stock) |\n` +
      `| Vehicles | ${vehicles.length} total (${availableVehicles} available) |\n\n` +
      `The system is running smoothly. ${lowStock > 0 ? `**${lowStock} product(s) need restocking.**` : "All stock levels are healthy."}`
    );
  }

  // --- Fallback ---
  return (
    "I can help you explore your **pest control ontology data**. Here are some things you can ask:\n\n" +
    "- *\"How many customers do we have?\"*\n" +
    "- *\"Show all technicians\"*\n" +
    "- *\"What jobs are pending?\"*\n" +
    "- *\"Total revenue\"*\n" +
    "- *\"Low stock products\"*\n" +
    "- *\"Show fleet vehicles\"*\n" +
    "- *\"Give me a summary\"*\n\n" +
    "Feel free to ask in English or Indonesian!"
  );
}

// ---------------------------------------------------------------------------
// MockLlmClient
// ---------------------------------------------------------------------------

export class MockLlmClient implements LlmClient {
  /** The most recent messages passed to chat(). Useful for test assertions. */
  lastMessages: ChatMessage[] = [];

  async chat(
    messages: ChatMessage[],
    options?: ChatOptions,
  ): Promise<ChatResponse> {
    this.lastMessages = messages;

    // Find the last user message
    const userMessages = messages.filter((m) => m.role === "user");
    const lastUserMessage = userMessages[userMessages.length - 1]?.content ?? "";

    // Code generation requests (keep existing behavior for generate-function)
    if (lastUserMessage.includes("generate") || lastUserMessage.includes("Generate")) {
      if (lastUserMessage.includes("TypeScript") || lastUserMessage.includes("function")) {
        return {
          message: {
            role: "assistant",
            content: "return args.x + args.y;",
          },
          usage: { promptTokens: 50, completionTokens: 20 },
          model: "mock",
        };
      }
    }

    // Check if this is a chat conversation (has system message with ontology context)
    const systemMsg = messages.find((m) => m.role === "system");
    const isOntologyChat =
      systemMsg?.content?.includes("ontology") ||
      systemMsg?.content?.includes("OpenFoundry");

    // /aip/query asks for a JSON-structured answer, and its prompt also
    // mentions the ontology; honour the structured request first, otherwise
    // the endpoint only ever sees prose it cannot parse.
    const wantsStructuredJson =
      systemMsg?.content?.includes("structure your response as JSON") ?? false;

    if (isOntologyChat && !wantsStructuredJson) {
      // Generate a smart, ontology-aware response
      let content: string;
      try {
        content = await generateSmartResponse(lastUserMessage, options?.ontologyRid);
      } catch (error) {
        if (!(error instanceof OntologyDataUnavailable)) throw error;
        content = error.message;
      }
      const tokens = content.length;
      return {
        message: { role: "assistant", content },
        usage: {
          promptTokens: Math.round(tokens * 0.8),
          completionTokens: Math.round(tokens * 0.3),
        },
        model: "mock-smart",
      };
    }

    // Default: structured JSON response (for /aip/query endpoint)
    return {
      message: {
        role: "assistant",
        content: JSON.stringify({
          answer: "The ontology contains 3 object types.",
          sources: [
            {
              type: "objectType",
              rid: "ri.ontology.main.object-type.abc",
              name: "Employee",
            },
          ],
          confidence: 0.92,
        }),
      },
      usage: { promptTokens: 100, completionTokens: 50 },
      model: "mock",
    };
  }

  async embed(texts: string[]): Promise<number[][]> {
    // Return deterministic fake embeddings (4 dimensions for testing)
    return texts.map((text) => {
      const seed = text.length;
      return [
        Math.sin(seed),
        Math.cos(seed),
        Math.sin(seed * 2),
        Math.cos(seed * 2),
      ];
    });
  }
}
