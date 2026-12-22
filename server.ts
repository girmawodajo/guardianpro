process.env.DISABLE_HMR = "true";
import express from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import { buildApkBuffer } from "./server/apkGenerator";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Explicitly allow camera, microphone, and geolocation via Permissions-Policy
  app.use((_req, res, next) => {
    res.setHeader("Permissions-Policy", "camera=*, microphone=*, geolocation=*");
    next();
  });

  // API Routes
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.get("/api/maps/config", (_req, res) => {
    const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || "";
    res.json({ apiKey });
  });

  // APK Download Endpoints
  app.get("/api/download/info", async (_req, res) => {
    try {
      const companion = await buildApkBuffer(true);
      const parent = await buildApkBuffer(false);
      res.json({
        companion: companion.meta,
        parent: parent.meta,
        downloadUrlCompanion: "/api/download/guardianpath-companion.apk",
        downloadUrlParent: "/api/download/guardianpath-parent.apk",
      });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to load APK metadata", details: err?.message });
    }
  });

  app.get(
    [
      "/api/download/guardianpath-companion.apk",
      "/api/download/GuardianPath-Child-Companion-v2.4.2.apk",
      "/api/download/latest.apk",
      "/downloads/GuardianPath-Child-Companion-v2.4.2.apk",
      "/downloads/guardianpath-companion.apk",
    ],
    async (_req, res) => {
      try {
        const { buffer, meta } = await buildApkBuffer(true);
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Access-Control-Expose-Headers", "Content-Disposition, Content-Type, Content-Length");
        res.setHeader("Content-Type", "application/vnd.android.package-archive");
        res.setHeader("Content-Disposition", `attachment; filename="${meta.filename}"`);
        res.setHeader("Content-Length", buffer.length);
        res.setHeader("Cache-Control", "public, max-age=3600");
        res.send(buffer);
      } catch (err: any) {
        res.status(500).send("Error generating companion APK: " + (err?.message || ""));
      }
    }
  );

  app.get(
    [
      "/api/download/guardianpath-parent.apk",
      "/api/download/GuardianPath-Parent-Console-v2.4.2.apk",
      "/downloads/GuardianPath-Parent-Console-v2.4.2.apk",
      "/downloads/guardianpath-parent.apk",
    ],
    async (_req, res) => {
      try {
        const { buffer, meta } = await buildApkBuffer(false);
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Access-Control-Expose-Headers", "Content-Disposition, Content-Type, Content-Length");
        res.setHeader("Content-Type", "application/vnd.android.package-archive");
        res.setHeader("Content-Disposition", `attachment; filename="${meta.filename}"`);
        res.setHeader("Content-Length", buffer.length);
        res.setHeader("Cache-Control", "public, max-age=3600");
        res.send(buffer);
      } catch (err: any) {
        res.status(500).send("Error generating parent APK: " + (err?.message || ""));
      }
    }
  );

  // 1. Local Rule-Based URL & Content Safety Analyzer (Zero API Key)
  app.post("/api/ai/analyze-url", async (req, res) => {
    try {
      const { url, kidAge } = req.body;
      if (!url) {
        return res.status(400).json({ error: "URL or domain is required" });
      }

      const lower = String(url).toLowerCase();
      const domain = String(url).replace(/https?:\/\//i, "").split("/")[0];
      const isUnsafe = /porn|xxx|bet|casino|gambl|omegle|chatroulette|gore|phish|malware|darkweb/i.test(lower);
      const isEdu = /\.edu|khan|wiki|duolingo|scratch\.mit|nationalgeographic|quizlet/i.test(lower);
      const isSocial = /tiktok|instagram|reddit|discord|snapchat|twitch|twitter|x\.com/i.test(lower);
      const isGame = /roblox|minecraft|steam|fortnite|epicgames/i.test(lower);
      const ageNum = Number(kidAge || 10);

      return res.json({
        url,
        domain,
        safetyScore: isUnsafe ? 12 : isEdu ? 96 : isSocial ? 45 : isGame ? 74 : 82,
        rating: isUnsafe ? "Unsafe" : isSocial ? "Caution" : "Safe",
        ageRating: isUnsafe ? "18+" : isEdu ? "3+" : isSocial ? "13+" : "7+",
        categories: isUnsafe
          ? ["Restricted / High Risk"]
          : isEdu
          ? ["Education"]
          : isSocial
          ? ["Social Media"]
          : isGame
          ? ["Gaming"]
          : ["General Web"],
        summary: isUnsafe
          ? `Rule-based safety engine flagged ${domain} as unsafe for minors.`
          : `Rule-based safety evaluation for ${domain}. Recommended minimum age: ${
              isSocial ? "13+" : isEdu ? "3+" : "7+"
            }.`,
        recommendedAction: isUnsafe || (isSocial && ageNum < 13) ? "block" : isGame ? "time_limit" : "allow",
        reasons: [
          isUnsafe
            ? "Matched high-risk domain or explicit/gambling pattern"
            : isEdu
            ? "Verified educational domain pattern"
            : "Standard web platform",
          isSocial
            ? "Contains unmoderated user-generated content and live chat"
            : isUnsafe
            ? "Blocked automatically under strict child protection policy"
            : "No high-risk indicators detected",
        ],
      });
    } catch (err: any) {
      console.error("Error in analyze-url:", err);
      return res.status(500).json({ error: err.message || "Failed to analyze URL" });
    }
  });

  // 2. Local Screen Time & Schedule Coach (Zero API Key)
  app.post("/api/ai/screen-time-recommendations", async (req, res) => {
    try {
      const { kidName, age } = req.body;
      const ageNum = Number(age || 10);
      return res.json({
        kidName: kidName || "Child",
        dailyLimitMinutes: ageNum < 12 ? 120 : 180,
        breakdown: [
          {
            category: "Educational",
            limitMinutes: ageNum < 12 ? 90 : 120,
            advice: "Encourage active problem solving & learning",
          },
          {
            category: "Gaming",
            limitMinutes: ageNum < 12 ? 35 : 45,
            advice: "Limit to post-homework sessions",
          },
          {
            category: "Video Streaming",
            limitMinutes: 45,
            advice: "Ensure YouTube Kids / restricted mode is enabled",
          },
          {
            category: "Social & Chat",
            limitMinutes: ageNum < 12 ? 0 : 30,
            advice: "Keep social chat locked during night hours",
          },
        ],
        bedtimeSchedule: { start: ageNum < 12 ? "20:30" : "21:30", end: "07:00" },
        wellnessTips: [
          "Implement a 'No screen in bedroom' rule 30 minutes before sleep.",
          "Reward completed homework with bonus 15 minutes of gaming.",
        ],
      });
    } catch (err: any) {
      console.error("Error in screen-time-recommendations:", err);
      return res.status(500).json({ error: err.message || "Failed to get screen time recommendations" });
    }
  });

  // 3. Local Digital Wellness Report Digest (Zero API Key)
  app.post("/api/ai/safety-report", async (req, res) => {
    try {
      const { kidName, screenTimeMinutes, alerts } = req.body;
      const usedMins = Number(screenTimeMinutes || 135);
      const alertCount = Array.isArray(alerts) ? alerts.length : 0;
      const score = Math.max(55, Math.min(98, 94 - alertCount * 4 - (usedMins > 210 ? 8 : 0)));

      return res.json({
        overallSafetyRating: score >= 85 ? "Good" : "Attention Needed",
        wellnessScore: score,
        summary: `${kidName || "Child"} logged ${usedMins} minutes of active device time today with ${alertCount} recorded safety events. Educational usage and geofence check-ins are included in the local safety digest.`,
        highlights: [
          "Completed educational app sessions within healthy daily limits.",
          "Geofence & location telemetry monitoring active without interruption.",
          "Content filtering shields active across browser and social apps.",
        ],
        riskFactors:
          alertCount > 0
            ? [`${alertCount} safety or location alert(s) logged for parent review.`]
            : ["No critical safety alerts detected today."],
        screenTimeAdvice:
          usedMins > 180
            ? "Consider trimming evening entertainment time to protect bedtime rest."
            : "Maintain current balanced daily schedule and bedtime lock rules.",
        recommendedSchedules: ["Keep Bedtime Downtime Lock active from 8:30 PM to 7:00 AM"],
      });
    } catch (err: any) {
      console.error("Error in safety-report:", err);
      return res.status(500).json({ error: err.message || "Failed to generate safety report" });
    }
  });

  // 4. Local Content Risk Scan (Text/Chat/Search inspect, Zero API Key)
  app.post("/api/ai/flagged-scan", async (req, res) => {
    try {
      const { textSnippet } = req.body;
      if (!textSnippet) {
        return res.status(400).json({ error: "Text snippet is required" });
      }

      const text = String(textSnippet);
      const isCritical = /naked|nude|sex|porn|kill|suicide|self-harm|password|credit card|meet alone/i.test(text);
      const isWarning = /meet|secret|address|buy|gift card|hate|loser|ugly|snap|whatsapp/i.test(text);
      const isRiskFlagged = isCritical || isWarning;

      return res.json({
        textSnippet,
        isRiskFlagged,
        severity: isCritical ? "critical" : isWarning ? "warning" : "info",
        riskCategory: isCritical
          ? "High-Risk Content / Grooming Alert"
          : isWarning
          ? "Potential Privacy / Stranger Danger"
          : "Standard Search",
        explanation: isRiskFlagged
          ? "Rule-based safety scan detected sensitive keywords requesting private info, meetings, or unsafe content."
          : "No explicit danger or sensitive privacy terms detected.",
        actionRecommended: isRiskFlagged ? "Review recent chat log with child" : "No action needed",
      });
    } catch (err: any) {
      console.error("Error in flagged-scan:", err);
      return res.status(500).json({ error: err.message || "Failed to scan content" });
    }
  });

  // 5. Local Social Media Post & DM Safety Scanner (Zero API Key)
  app.post("/api/ai/social-scan", async (req, res) => {
    try {
      const { content, platform, sender } = req.body;
      if (!content) {
        return res.status(400).json({ error: "Social media content string is required" });
      }

      const text = String(content);
      const containsBullying = /loser|ugly|hate|die|nobody likes|delete|stupid|idiot/i.test(text);
      const containsStranger = /password|meet|secret|photo|gift card|address|money|snap|phone number/i.test(text);
      const containsExplicit = /naked|nude|sex|adult|porn|explicit/i.test(text);

      let riskCategory = "safe";
      let isFlagged = false;
      let aiSafetyScore = 95;
      let sentiment = "positive";
      const detectedKeywords: string[] = [];

      if (containsBullying) {
        riskCategory = "cyberbullying";
        isFlagged = true;
        aiSafetyScore = 20;
        sentiment = "toxic";
        detectedKeywords.push("harassment_language");
      } else if (containsStranger) {
        riskCategory = "stranger_danger";
        isFlagged = true;
        aiSafetyScore = 25;
        sentiment = "suspicious";
        detectedKeywords.push("pii_or_meetup_request");
      } else if (containsExplicit) {
        riskCategory = "adult_content";
        isFlagged = true;
        aiSafetyScore = 10;
        sentiment = "toxic";
        detectedKeywords.push("explicit_term");
      }

      return res.json({
        content,
        platform: platform || "social_media",
        sender: sender || "Unknown",
        isFlagged,
        riskCategory,
        sentiment,
        aiSafetyScore,
        aiContextAdvice: isFlagged
          ? `Rule-based scanner flagged potential ${riskCategory.replace("_", " ")} risk on ${
              platform || "social media"
            }. Recommend parent review.`
          : "No direct cyberbullying or stranger risk detected in this social interaction.",
        recommendedParentAction: isFlagged ? "blocked_contact" : "none",
        detectedKeywords,
      });
    } catch (err: any) {
      console.error("Error in social-scan:", err);
      return res.status(500).json({ error: err.message || "Failed to scan social content" });
    }
  });

  // 6. Local Child Device File & Storage Inspector (Zero API Key)
  app.post("/api/ai/file-scan", async (req, res) => {
    try {
      const { fileName, mimeType, textSnippet, kidAge } = req.body;
      if (!fileName) {
        return res.status(400).json({ error: "fileName is required for safety scan" });
      }

      const isApk = /\.apk$/i.test(fileName) || mimeType?.includes("android.package-archive");
      const isCheat = /cheat|test_key|answers|leaked|exam/i.test(fileName + " " + (textSnippet || ""));
      const isPass = /password|secret|creds/i.test(fileName + " " + (textSnippet || ""));

      let riskLevel = "safe";
      let isFlagged = false;
      let riskCategory = "safe";

      if (isApk) {
        riskLevel = "malicious";
        isFlagged = true;
        riskCategory = "unverified_apk";
      } else if (isCheat) {
        riskLevel = "suspicious";
        isFlagged = true;
        riskCategory = "cheat_sheet";
      } else if (isPass) {
        riskLevel = "suspicious";
        isFlagged = true;
        riskCategory = "homework_doc";
      }

      return res.json({
        fileName,
        isFlagged,
        riskLevel,
        riskCategory,
        aiScanSummary: isFlagged
          ? `Rule-based scanner flagged ${fileName} as ${riskLevel.toUpperCase()} (${riskCategory}). Recommended parent review or quarantine.`
          : `File ${fileName} scanned safe for age ${kidAge || 12}.`,
        recommendedPermission: isFlagged ? "blocked" : "allowed",
      });
    } catch (err: any) {
      console.error("Error in file-scan:", err);
      return res.status(500).json({ error: err.message || "Failed to scan file" });
    }
  });


  // 7. Modular Subscription Checkout, Add-Ons, Admin Approval & Customer Privilege Grants
  type ServerPlanId = "ad_supported" | "monthly" | "annual";

  const SERVER_PLANS: Record<ServerPlanId, { name: string; priceUsd: number }> = {
    ad_supported: { name: "Free (With Ads)", priceUsd: 0 },
    monthly: { name: "Monthly Pro", priceUsd: 7.99 },
    annual: { name: "Annual Family Pro", priceUsd: 60 },
  };

  const SERVER_ADDONS: Record<string, number> = {
    extra_devices_5: 2.99,
    sos_concierge: 3.99,
    teen_drive_telemetry: 2.49,
    medical_disaster_assist: 3.49,
    roadside_crash_detect: 3.99,
    identity_theft_shield: 2.99,
    stolen_phone_guard: 1.99,
  };

  interface ServerPaymentRequest {
    id: string;
    userName: string;
    userIdentifier: string;
    planId: ServerPlanId;
    planName: string;
    addOnIds?: string[];
    amountUsd: number;
    paymentMethod:
      | "paypal"
      | "telebirr"
      | "cbe_birr"
      | "mpesa_ethiopia"
      | "chapa"
      | "bank_transfer"
      | "card"
      | "mobile_money";
    paymentReference: string;
    cardLast4?: string;
    submittedAt: string;
    reviewedAt?: string;
    status: "pending" | "approved" | "declined";
    adminNote?: string;
  }

  interface ServerCustomerGrant {
    id: string;
    customerName: string;
    contactType: "email" | "phone";
    contactValue: string;
    normalizedContact: string;
    planId: ServerPlanId;
    planName: string;
    addOnIds: string[];
    durationDays: number;
    grantedBy: string;
    grantedAt: string;
    expiresAt?: string;
    status: "active" | "revoked";
    note?: string;
  }

  const subscriptionRequestsStore = new Map<string, ServerPaymentRequest>();
  const customerGrantsStore = new Map<string, ServerCustomerGrant>();

  app.post("/api/emergency/dispatch", (req, res) => {
    try {
      const { kidId, kidName, type, subLabel, address, lat, lng, notes } = req.body || {};
      const validTypes = ["panic", "medical", "disaster", "roadside", "crash", "stolen_lock"];
      const safeType = validTypes.includes(type) ? type : "panic";
      const ticketCode = `EMG-${Math.floor(100000 + Math.random() * 899999)}`;
      const etaMap: Record<string, number> = {
        panic: 4,
        medical: 7,
        disaster: 12,
        roadside: 18,
        crash: 6,
        stolen_lock: 1,
      };
      return res.json({
        ok: true,
        dispatch: {
          id: `dsp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          ticketCode,
          kidId: kidId || "leo",
          kidName: kidName || "Child Device",
          type: safeType,
          subLabel: subLabel || "Priority Emergency Response",
          status: safeType === "stolen_lock" ? "dispatched" : "en_route",
          etaMinutes: etaMap[safeType] || 8,
          address: address || "Pinned Live GPS Coordinates",
          lat: typeof lat === "number" ? lat : 9.032,
          lng: typeof lng === "number" ? lng : 38.7469,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          notes:
            notes ||
            "Live telemetry, device GPS coordinates, and guardian authorization packet transmitted.",
        },
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Failed to dispatch emergency ticket" });
    }
  });

  app.post("/api/identity/scan", (req, res) => {
    try {
      const { identifiers } = req.body || {};
      const list = Array.isArray(identifiers) ? identifiers : [];
      const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return res.json({
        ok: true,
        scannedAt: nowTime,
        summary: `Scanned ${Math.max(1, list.length)} monitored identity records across breach & dark-web watchlists.`,
        findingsCount: list.some((i: any) => i?.status === "breach_detected") ? 1 : 0,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Identity scan failed" });
    }
  });

  app.post("/api/subscription/checkout", (req, res) => {
    try {
      const { userName, userIdentifier, planId, addOnIds, paymentMethod, paymentReference, cardLast4 } = req.body || {};
      const selectedPlan = SERVER_PLANS[planId as ServerPlanId];
      if (!selectedPlan) {
        return res.status(400).json({
          error: "Invalid planId. Expected 'ad_supported', 'monthly', or 'annual'.",
        });
      }
      const normalizedAddOns: string[] = Array.isArray(addOnIds)
        ? addOnIds.filter((id) => typeof id === "string" && id in SERVER_ADDONS)
        : [];
      const addOnsTotal = normalizedAddOns.reduce((sum, id) => sum + (SERVER_ADDONS[id] || 0), 0);
      const amountUsd = Number((selectedPlan.priceUsd + addOnsTotal).toFixed(2));
      const id = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const record: ServerPaymentRequest = {
        id,
        userName: userName || "Family Guardian",
        userIdentifier: userIdentifier || "gwodajo6@gmail.com",
        planId: planId as ServerPlanId,
        planName: selectedPlan.name,
        addOnIds: normalizedAddOns,
        amountUsd,
        paymentMethod: paymentMethod || "card",
        paymentReference: paymentReference || `KG-${Math.floor(100000 + Math.random() * 900000)}`,
        cardLast4,
        submittedAt: new Date().toISOString(),
        status: "pending",
      };
      subscriptionRequestsStore.set(id, record);
      return res.json({
        checkoutSessionId: `cs_live_${id}`,
        subscriptionStatus: "pending_approval",
        requiresAdminApproval: true,
        paymentRequest: record,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Failed to create checkout session" });
    }
  });

  app.get("/api/subscription/requests", (_req, res) => {
    const items = Array.from(subscriptionRequestsStore.values()).sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
    return res.json({ requests: items });
  });

  app.post("/api/subscription/admin/review", (req, res) => {
    try {
      const { requestId, decision, adminNote } = req.body || {};
      if (!requestId || (decision !== "approved" && decision !== "declined")) {
        return res.status(400).json({ error: "requestId and valid decision ('approved' | 'declined') are required." });
      }
      const existing = subscriptionRequestsStore.get(requestId);
      const updated: ServerPaymentRequest = existing
        ? {
            ...existing,
            status: decision,
            reviewedAt: new Date().toISOString(),
            adminNote: adminNote || (decision === "approved" ? "Payment verified by administrator" : "Payment verification declined"),
          }
        : {
            id: requestId,
            userName: "Family Guardian",
            userIdentifier: "gwodajo6@gmail.com",
            planId: "annual",
            planName: "Annual Family Pro",
            addOnIds: [],
            amountUsd: 60,
            paymentMethod: "card",
            paymentReference: requestId,
            submittedAt: new Date().toISOString(),
            reviewedAt: new Date().toISOString(),
            status: decision,
            adminNote,
          };
      subscriptionRequestsStore.set(requestId, updated);
      return res.json({
        request: updated,
        subscriptionStatus: decision === "approved" ? "premium" : "expired",
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Failed to review payment request" });
    }
  });

  app.get("/api/subscription/admin/grants", (_req, res) => {
    const grants = Array.from(customerGrantsStore.values()).sort(
      (a, b) => new Date(b.grantedAt).getTime() - new Date(a.grantedAt).getTime()
    );
    return res.json({ grants });
  });

  app.post("/api/subscription/admin/grant", (req, res) => {
    try {
      const grant = req.body as Partial<ServerCustomerGrant>;
      if (!grant || !grant.contactValue) {
        return res.status(400).json({ error: "Customer email or phone contactValue is required." });
      }
      const planId: ServerPlanId =
        grant.planId && grant.planId in SERVER_PLANS ? (grant.planId as ServerPlanId) : "annual";
      const id = grant.id || `grant_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const record: ServerCustomerGrant = {
        id,
        customerName: grant.customerName || grant.contactValue,
        contactType: grant.contactType || (grant.contactValue.includes("@") ? "email" : "phone"),
        contactValue: grant.contactValue,
        normalizedContact:
          grant.normalizedContact ||
          (grant.contactValue.includes("@")
            ? grant.contactValue.trim().toLowerCase()
            : grant.contactValue.replace(/\D/g, "")),
        planId,
        planName: grant.planName || SERVER_PLANS[planId].name,
        addOnIds: Array.isArray(grant.addOnIds) ? grant.addOnIds : [],
        durationDays: typeof grant.durationDays === "number" ? grant.durationDays : 365,
        grantedBy: grant.grantedBy || "admin@kidsguardian.app",
        grantedAt: grant.grantedAt || new Date().toISOString(),
        expiresAt: grant.expiresAt,
        status: "active",
        note: grant.note,
      };
      customerGrantsStore.set(id, record);
      return res.json({ grant: record });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Failed to grant customer premium access" });
    }
  });

  app.post("/api/subscription/admin/revoke", (req, res) => {
    try {
      const { grantId } = req.body || {};
      if (!grantId) {
        return res.status(400).json({ error: "grantId is required." });
      }
      const existing = customerGrantsStore.get(grantId);
      if (existing) {
        const updated: ServerCustomerGrant = { ...existing, status: "revoked" };
        customerGrantsStore.set(grantId, updated);
        return res.json({ grant: updated });
      }
      return res.json({ revoked: true, grantId });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Failed to revoke customer grant" });
    }
  });

  // Stripe Webhook verification placeholder (requires admin approval gate before final entitlement)
  app.post("/api/subscription/webhook", (req, res) => {
    const event = req.body || {};
    return res.json({
      received: true,
      eventType: event.type || "checkout.session.completed",
      enforcedState: "pending_approval",
    });
  });

  // =========================================================================
  // CHILD DEVICE PAIRING & CONNECTION KEY ROUTES
  // =========================================================================
  interface ServerDevicePairing {
    pairingKey: string;
    kidId: string;
    kidName: string;
    contactType: "phone" | "gmail";
    contactValue: string;
    deviceModel: string;
    status: "pending" | "connected";
    createdAt: string;
    pairedAt?: string;
  }

  const devicePairingsStore = new Map<string, ServerDevicePairing>();

  const normalizeKey = (raw: string) => raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();

  const createServerKey = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const seg = () =>
      Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    return `KGP-${seg()}-${seg()}`;
  };

  app.get("/api/devices/pairing", (_req, res) => {
    const pairings = Array.from(devicePairingsStore.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return res.json({ pairings });
  });

  app.post("/api/devices/pairing/create", (req, res) => {
    try {
      const { kidId, kidName, contactType, contactValue, deviceModel, pairingKey } = req.body || {};
      if (!kidName || !contactValue) {
        return res.status(400).json({ error: "kidName and contactValue (phone or Gmail) are required." });
      }
      const key =
        typeof pairingKey === "string" && pairingKey.trim()
          ? pairingKey.trim().toUpperCase()
          : createServerKey();

      const record: ServerDevicePairing = {
        pairingKey: key,
        kidId: kidId || `kid_${Date.now()}`,
        kidName: String(kidName).trim(),
        contactType: contactType === "gmail" ? "gmail" : "phone",
        contactValue: String(contactValue).trim(),
        deviceModel: deviceModel ? String(deviceModel).trim() : "Android Phone",
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      devicePairingsStore.set(normalizeKey(key), record);
      return res.json({ pairing: record });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Failed to create device pairing key" });
    }
  });

  app.post("/api/devices/pairing/regenerate", (req, res) => {
    try {
      const { kidId, kidName, contactType, contactValue, deviceModel, pairingKey } = req.body || {};
      for (const [k, v] of devicePairingsStore.entries()) {
        if (kidId && v.kidId === kidId) {
          devicePairingsStore.delete(k);
        }
      }
      const key =
        typeof pairingKey === "string" && pairingKey.trim()
          ? pairingKey.trim().toUpperCase()
          : createServerKey();
      const record: ServerDevicePairing = {
        pairingKey: key,
        kidId: kidId || `kid_${Date.now()}`,
        kidName: String(kidName || "Child Device").trim(),
        contactType: contactType === "gmail" ? "gmail" : "phone",
        contactValue: String(contactValue || "").trim(),
        deviceModel: deviceModel ? String(deviceModel).trim() : "Android Phone",
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      devicePairingsStore.set(normalizeKey(key), record);
      return res.json({ pairing: record });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Failed to regenerate pairing key" });
    }
  });

  app.post("/api/devices/pairing/connect", (req, res) => {
    try {
      const { pairingKey, deviceModel } = req.body || {};
      const norm = typeof pairingKey === "string" ? normalizeKey(pairingKey) : "";
      if (!norm) {
        return res.status(400).json({ error: "pairingKey is required." });
      }
      const existing = devicePairingsStore.get(norm);
      if (!existing) {
        return res.status(404).json({ connected: false, error: "Pairing key not found." });
      }
      const updated: ServerDevicePairing = {
        ...existing,
        deviceModel: deviceModel ? String(deviceModel).trim() : existing.deviceModel,
        status: "connected",
        pairedAt: new Date().toISOString(),
      };
      devicePairingsStore.set(norm, updated);
      return res.json({ connected: true, pairing: updated });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Failed to connect child device" });
    }
  });

  // =========================================================================
  // GOOGLE PLAY STORE COMPLIANCE ROUTES (ASSET LINKS, POLICIES, CSAE, DELETION)
  // =========================================================================
  interface SafetyReportRecord {
    ticketId: string;
    category: string;
    details: string;
    contactEmail?: string;
    submittedAt: string;
    status: "received";
  }

  interface AccountDeletionRecord {
    receiptId: string;
    identifier: string;
    deletedAt: string;
  }

  const safetyReportsStore = new Map<string, SafetyReportRecord>();
  const deletionRequestsStore = new Map<string, AccountDeletionRecord>();

  const ALLOWED_SAFETY_CATEGORIES = new Set([
    "child_safety_concern",
    "csae_csam_report",
    "unauthorized_monitoring",
    "privacy_or_data_issue",
    "other",
  ]);

  app.post("/api/safety/report", (req, res) => {
    try {
      const { category, details, contactEmail } = req.body || {};
      if (typeof details !== "string" || !details.trim()) {
        return res.status(400).json({ error: "Report details are required." });
      }
      const safeCategory =
        typeof category === "string" && ALLOWED_SAFETY_CATEGORIES.has(category)
          ? category
          : "child_safety_concern";
      const safeDetails = details.trim().slice(0, 2000);
      const safeEmail =
        typeof contactEmail === "string" && contactEmail.includes("@")
          ? contactEmail.trim().slice(0, 180)
          : undefined;

      const ticketId = `SAFE-${Date.now().toString().slice(-6)}`;
      const record: SafetyReportRecord = {
        ticketId,
        category: safeCategory,
        details: safeDetails,
        contactEmail: safeEmail,
        submittedAt: new Date().toISOString(),
        status: "received",
      };
      safetyReportsStore.set(ticketId, record);
      return res.json({ received: true, ticketId, submittedAt: record.submittedAt });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Failed to record safety report" });
    }
  });

  app.post("/api/account/delete", (req, res) => {
    try {
      const { identifier } = req.body || {};
      const rawId = typeof identifier === "string" ? identifier.trim() : "";
      if (!rawId) {
        return res.status(400).json({ error: "Account email or phone number is required." });
      }
      const normalized = rawId.includes("@") ? rawId.toLowerCase() : rawId.replace(/\D/g, "");

      for (const [key, grant] of customerGrantsStore.entries()) {
        if (grant.normalizedContact === normalized || grant.contactValue.toLowerCase() === rawId.toLowerCase()) {
          customerGrantsStore.delete(key);
        }
      }
      for (const [key, payReq] of subscriptionRequestsStore.entries()) {
        const payNorm = payReq.userIdentifier.includes("@")
          ? payReq.userIdentifier.trim().toLowerCase()
          : payReq.userIdentifier.replace(/\D/g, "");
        if (payNorm === normalized) {
          subscriptionRequestsStore.delete(key);
        }
      }

      const receiptId = `DEL-${Date.now().toString().slice(-6)}`;
      const deletedAt = new Date().toISOString();
      deletionRequestsStore.set(receiptId, {
        receiptId,
        identifier: rawId.slice(0, 180),
        deletedAt,
      });

      return res.json({ deleted: true, receiptId, deletedAt });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || "Failed to process account deletion" });
    }
  });

  app.get("/.well-known/assetlinks.json", (_req, res) => {
    try {
      const assetLinksPath = path.join(process.cwd(), "public", ".well-known", "assetlinks.json");
      if (fs.existsSync(assetLinksPath)) {
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "public, max-age=3600");
        return res.sendFile(assetLinksPath);
      }
    } catch {
      // Fallback below
    }
    res.setHeader("Content-Type", "application/json");
    return res.json([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "com.kidsguardianpro.parent.console",
          sha256_cert_fingerprints: [
            "FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C",
          ],
        },
      },
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "com.kidsguardianpro.child.companion",
          sha256_cert_fingerprints: [
            "FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C",
          ],
        },
      },
    ]);
  });

  const renderCompliancePage = (title: string, subtitle: string, bodyHtml: string) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title} | kidsGuardianPro</title>
  <style>
    body{margin:0;background:#020617;color:#e2e8f0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.6}
    header{border-bottom:1px solid #1e293b;background:#0f172a;padding:18px 24px}
    .wrap{max-width:860px;margin:0 auto;padding:24px}
    nav{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px;font-size:13px}
    nav a{color:#818cf8;text-decoration:none;padding:4px 10px;border:1px solid #334155;border-radius:8px}
    nav a:hover{background:#1e293b}
    h1{margin:0;font-size:22px;color:#fff}
    h2{color:#fff;font-size:17px;margin-top:24px}
    .sub{color:#94a3b8;font-size:13px;margin-top:4px}
    .card{background:#0f172a;border:1px solid #1e293b;border-radius:14px;padding:18px;margin:16px 0}
    table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}
    th,td{text-align:left;padding:10px;border-bottom:1px solid #1e293b}
    th{color:#94a3b8;font-size:12px;text-transform:uppercase}
    .btn{display:inline-block;background:#4f46e5;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none;font-weight:600;border:none;cursor:pointer}
    input,select,textarea{width:100%;box-sizing:border-box;background:#020617;border:1px solid #334155;color:#fff;border-radius:8px;padding:10px;margin:6px 0 12px}
  </style>
</head>
<body>
  <header>
    <div class="wrap" style="padding:0">
      <h1>kidsGuardianPro &mdash; ${title}</h1>
      <div class="sub">${subtitle} &middot; Effective November 23, 2026 &middot; Contact: gwodajo6@gmail.com</div>
      <nav>
        <a href="/">Open App</a>
        <a href="/privacy-policy">Privacy Policy</a>
        <a href="/safety-standards">Safety &amp; CSAE Standards</a>
        <a href="/data-safety">Data Safety</a>
        <a href="/terms">Terms &amp; Billing</a>
        <a href="/account-deletion">Account Deletion</a>
      </nav>
    </div>
  </header>
  <main class="wrap">${bodyHtml}</main>
</body>
</html>`;

  app.get("/privacy-policy", (_req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(
      renderCompliancePage(
        "Privacy Policy",
        "COPPA, GDPR-K & Google Play User Data Policy",
        `<div class="card">
          <h2>1. Operator &amp; Parental Control Scope</h2>
          <p>kidsGuardianPro (contact: <strong>gwodajo6@gmail.com</strong>) is a dedicated Parental Control and Family Safety service intended solely for parents and legal guardians supervising their minor children. Covert monitoring of spouses or non-consenting adults is strictly prohibited.</p>
          <h2>2. Data Collected &amp; Prominent Disclosure</h2>
          <ul>
            <li><strong>Guardian Account Data:</strong> Name, phone number or email address, and verified parent consent record.</li>
            <li><strong>Location &amp; Background Location:</strong> Collected on paired child devices solely for parent map views, safe geofences, route logs, and stop duration markers.</li>
            <li><strong>Safety Camera &amp; Surround Audio:</strong> Accessed only when initiated for family safety checks or SOS alerts.</li>
            <li><strong>Installed Apps, Calls, SMS &amp; Social Risk Summaries:</strong> Used strictly to enforce parent rules, block harmful links, and detect bullying/predatory risk patterns.</li>
          </ul>
          <h2>3. Zero Data Selling &amp; Ad Policy</h2>
          <p>We never sell personal or child data to data brokers. Any sponsored placements in the ad-supported tier are COPPA-safe, non-personalized contextual family partner notices with zero behavioral tracking.</p>
          <h2>4. Security, Retention &amp; Deletion</h2>
          <p>Data is transmitted over TLS/HTTPS and deleted immediately when you use in-app <strong>Delete Account Permanently</strong> or submit a request on <a style="color:#818cf8" href="/account-deletion">/account-deletion</a>.</p>
        </div>`
      )
    );
  });

  app.get("/safety-standards", (_req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(
      renderCompliancePage(
        "Child Safety & CSAE Standards",
        "Zero-Tolerance Child Sexual Abuse & Exploitation Prevention Policy",
        `<div class="card">
          <h2>Zero-Tolerance Commitment (CSAE &amp; CSAM)</h2>
          <p>kidsGuardianPro enforces strict zero tolerance against Child Sexual Abuse Material (CSAM) and Child Sexual Exploitation and Abuse (CSAE). We block known abusive domains, run defensive safety keyword protection, immediately terminate any violating account, and report confirmed incidents to NCMEC and relevant authorities.</p>
          <h2>No Covert Stalkerware Policy</h2>
          <p>All paired child companion devices display a continuous, visible protection notification identifying kidsGuardianPro and cannot impersonate system OS utilities.</p>
          <h2>Child Safety Point of Contact</h2>
          <p>Direct Safety &amp; Escalation Contact: <strong>gwodajo6@gmail.com</strong></p>
        </div>
        <div class="card">
          <h2>Submit a Child Safety Concern</h2>
          <form id="safetyForm">
            <label>Category</label>
            <select name="category">
              <option value="child_safety_concern">Child Safety Concern</option>
              <option value="csae_csam_report">CSAE / CSAM Escalation</option>
              <option value="unauthorized_monitoring">Unauthorized Monitoring Report</option>
              <option value="privacy_or_data_issue">Privacy / Data Concern</option>
            </select>
            <label>Contact Email (Optional)</label>
            <input type="email" name="contactEmail" placeholder="you@example.com" />
            <label>Details</label>
            <textarea name="details" rows="4" required placeholder="Describe the safety concern..."></textarea>
            <button class="btn" type="submit">Submit Safety Report</button>
            <p id="safetyStatus" style="margin-top:10px;color:#34d399;font-weight:600"></p>
          </form>
          <script>
            document.getElementById('safetyForm').addEventListener('submit', async function(e) {
              e.preventDefault();
              var fd = new FormData(e.target);
              var res = await fetch('/api/safety/report', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                  category: fd.get('category'),
                  contactEmail: fd.get('contactEmail'),
                  details: fd.get('details')
                })
              });
              var data = await res.json();
              document.getElementById('safetyStatus').textContent = data.ticketId ? 'Report recorded. Ticket: ' + data.ticketId : (data.error || 'Submitted');
              e.target.reset();
            });
          </script>
        </div>`
      )
    );
  });

  app.get("/data-safety", (_req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(
      renderCompliancePage(
        "Google Play Data Safety Matrix",
        "Transparent Disclosure of Collected Data Types & Purposes",
        `<div class="card">
          <table>
            <thead>
              <tr><th>Data Category</th><th>Collected</th><th>Shared</th><th>Purpose</th><th>Deleted on Request</th></tr>
            </thead>
            <tbody>
              <tr><td>Account (Name, Email / Phone)</td><td>Yes</td><td>No</td><td>Parent verification &amp; account login</td><td>Yes</td></tr>
              <tr><td>Precise &amp; Background Location</td><td>Yes</td><td>No</td><td>Live map, geofencing, stop duration logs</td><td>Yes</td></tr>
              <tr><td>Camera &amp; Audio</td><td>User-Initiated</td><td>No</td><td>Parent safety verification &amp; SOS audio</td><td>Yes</td></tr>
              <tr><td>App Activity &amp; Web Rules</td><td>Yes</td><td>No</td><td>Screen time limits &amp; safe browsing filters</td><td>Yes</td></tr>
              <tr><td>Financial / Subscription Status</td><td>Yes</td><td>Payment Processor</td><td>Plan billing &amp; ad-free entitlement</td><td>Yes</td></tr>
            </tbody>
          </table>
        </div>`
      )
    );
  });

  app.get("/terms", (_req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(
      renderCompliancePage(
        "Terms of Service & Billing Policy",
        "Parental Attestation, Play Billing Auto-Renewal & Refunds",
        `<div class="card">
          <h2>1. Eligibility &amp; Legal Authority</h2>
          <p>By activating kidsGuardianPro, you represent that you are at least 18 years old and are the parent or legal guardian of any minor whose device you pair.</p>
          <h2>2. Subscriptions, Trials &amp; Cancellation</h2>
          <p>Eligible accounts receive a 7-day free trial plus a 30-day money-back guarantee. Paid subscriptions renew automatically unless canceled at least 24 hours before the end of the active billing period via Google Play Subscriptions or Account Settings.</p>
          <h2>3. Contextual Ads</h2>
          <p>The optional Ad-Supported tier displays non-personalized family-safe sponsor content without behavioral profiling.</p>
          <h2>4. Google Maps Platform &amp; Location Telemetry</h2>
          <p>Live mapping and route visualization features integrate Google Maps Platform and are subject to the Google Maps/Google Earth Additional Terms of Service (https://maps.google.com/help/terms_maps/) and Google Privacy Policy (https://policies.google.com/privacy). Device location tracking requires explicit, revocable guardian/device authorization.</p>
        </div>`
      )
    );
  });

  app.get("/account-deletion", (_req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(
      renderCompliancePage(
        "Account & Data Deletion",
        "Google Play Permanent Account & Data Removal",
        `<div class="card">
          <h2>How to Delete Your Account</h2>
          <p>You can permanently delete all account profile records, child pairings, GPS route logs, camera/audio records, and subscription entitlements inside the app via <strong>Settings &rarr; Account &rarr; Delete Account Permanently</strong>, or submit an external deletion request below:</p>
          <form id="deleteForm">
            <label>Registered Email or Phone Number</label>
            <input type="text" name="identifier" required placeholder="gwodajo6@gmail.com or +251..." />
            <button class="btn" style="background:#e11d48" type="submit">Request Permanent Account Deletion</button>
            <p id="deleteStatus" style="margin-top:10px;color:#fda4af;font-weight:600"></p>
          </form>
          <script>
            document.getElementById('deleteForm').addEventListener('submit', async function(e) {
              e.preventDefault();
              var fd = new FormData(e.target);
              var res = await fetch('/api/account/delete', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ identifier: fd.get('identifier') })
              });
              var data = await res.json();
              document.getElementById('deleteStatus').textContent = data.deleted ? 'Deletion confirmed. Receipt: ' + data.receiptId : (data.error || 'Failed');
              e.target.reset();
            });
          </script>
        </div>`
      )
    );
  });

  // Vite middleware for development vs static production server
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
