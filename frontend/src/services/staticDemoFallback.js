/**
 * Static Showcase Fallback for GitHub Pages (Static Frontend Hosting)
 * Only activated when hosted on static domains (e.g., *.github.io) with no reachable FastAPI backend.
 * Keeps all dashboard visualizations, interactive OpenStreetMap routing, depot discovery,
 * ML benchmark reports, and vehicle meta-pattern telemetry explorable online.
 */

const DEMO_DEPOTS = [
  { id: "DEPOT_CHENNAI", name: "Chennai Central Fleet Depot", address: "Guindy, Chennai, TN 600032", latitude: 13.0827, longitude: 80.2707, contact_number: "+91 44 2235 9001", manager_name: "K. Ramanathan", operating_status: "ACTIVE", storage_capacity: 600, total_inventory: 2, available_inventory: 0, bus_count: 25 },
  { id: "DEPOT_SALEM", name: "Salem Highway Logistics Depot", address: "NH-44 Bypass Junction, Salem, TN 636005", latitude: 11.6643, longitude: 78.1460, contact_number: "+91 427 244 8810", manager_name: "S. Venkatesh", operating_status: "ACTIVE", storage_capacity: 450, total_inventory: 18, available_inventory: 16, bus_count: 8 },
  { id: "DEPOT_TRICHY", name: "Tiruchirappalli Central Transit Depot", address: "Cantonment, Trichy, TN 620001", latitude: 10.7905, longitude: 78.7047, contact_number: "+91 431 241 5520", manager_name: "P. Balasubramanian", operating_status: "ACTIVE", storage_capacity: 400, total_inventory: 12, available_inventory: 11, bus_count: 7 },
  { id: "DEPOT_COIMBATORE", name: "Coimbatore Western Express Depot", address: "Peelamedu, Coimbatore, TN 641004", latitude: 11.0168, longitude: 76.9558, contact_number: "+91 422 257 3340", manager_name: "M. Suresh", operating_status: "ACTIVE", storage_capacity: 500, total_inventory: 14, available_inventory: 14, bus_count: 25 },
  { id: "DEPOT_MADURAI", name: "Madurai Southern Gateway Depot", address: "Mattuthavani, Madurai, TN 625007", latitude: 9.9252, longitude: 78.1198, contact_number: "+91 452 258 7760", manager_name: "R. Anbazhagan", operating_status: "ACTIVE", storage_capacity: 450, total_inventory: 8, available_inventory: 8, bus_count: 10 },
  { id: "DEPOT_BANGALORE", name: "Bengaluru Inter-State Terminal Depot", address: "Electronic City, Bengaluru, KA 560100", latitude: 12.9716, longitude: 77.5946, contact_number: "+91 80 2852 9900", manager_name: "C. Mohan", operating_status: "ACTIVE", storage_capacity: 550, total_inventory: 20, available_inventory: 18, bus_count: 12 }
];

const DEMO_BUSES = Array.from({ length: 12 }, (_, idx) => {
  const num = idx === 0 ? 42 : idx;
  const id = `BUS_${String(num).padStart(4, "0")}`;
  const isCritical = id === "BUS_0042";
  return {
    id,
    bus_type: idx % 3 === 0 ? "Volvo AC" : idx % 3 === 1 ? "Express Deluxe" : "City Bus",
    bus_age_months: 18 + (idx * 3),
    total_distance_km: 95000 + idx * 12400,
    current_depot_id: idx % 2 === 0 ? "DEPOT_CHENNAI" : "DEPOT_COIMBATORE",
    readiness_status: isCritical ? "NOT READY FOR AUTHORIZED DISPATCH" : "READY FOR AUTHORIZED DISPATCH",
    safety_hold_reason: isCritical ? "Safety Hold: Position RR tyre (T_BUS_0042_RR) has critical tread wear (2.8mm) and predicted RUL of 120km." : null,
    tyres_count: 6,
    critical_tyres_count: isCritical ? 1 : 0
  };
});

const DEMO_HAZARDS = [
  { id: "HAZ_TN_001", hazard_type: "ACCIDENT_BLACKSPOT", name: "Krishnagiri NH44 Steep Curve", description: "High-speed gradient curve with elevated braking wear.", severity: "HIGH", latitude: 12.5186, longitude: 78.2137, corridor: "Chennai-Salem-Coimbatore NH44/NH48", tyre_stress_factor: 1.5, is_active: true },
  { id: "HAZ_TN_002", hazard_type: "POTHOLE_CLUSTER", name: "Ulundurpet Bypass Pothole Stretch", description: "Heavy surface irregularity causing bead & shoulder stress.", severity: "CRITICAL", latitude: 11.6901, longitude: 79.2903, corridor: "Chennai-Trichy NH38", tyre_stress_factor: 1.8, is_active: true },
  { id: "HAZ_TN_003", hazard_type: "CONSTRUCTION_ZONE", name: "Avinashi Elevated Flyover Work", description: "Sharp aggregate & narrow lane shifting.", severity: "MODERATE", latitude: 11.1926, longitude: 77.2686, corridor: "Salem-Coimbatore NH544", tyre_stress_factor: 1.3, is_active: true }
];

const DEMO_NOTIFICATIONS = [
  { id: 1, title: "PRE-DEPARTURE HOLD: BUS_0042", message: "T_BUS_0042_RR flagged Critical (2.8mm tread, 86.5% burst prob). Replacement requisition queued via Salem Depot.", category: "SAFETY_ALERT", priority: "CRITICAL", is_read: false, created_at: new Date().toISOString() },
  { id: 2, title: "Fleet Command AI Static Preview Active", message: "Viewing GitHub Pages static showcase. Connect a FastAPI backend URL in System Settings or run locally for live PyTorch/XGBoost inference.", category: "SYSTEM", priority: "LOW", is_read: false, created_at: new Date().toISOString() }
];

function buildDailyAnalytics(busId) {
  return Array.from({ length: 14 }, (_, i) => ({
    date: `Day ${i + 1}`,
    distance_km: Math.round(320 + Math.sin(i * 0.7) * 55 + (busId === "BUS_0042" ? 45 : 0)),
    avg_speed_kmh: busId === "BUS_0042" ? 66 : 58,
    harsh_braking: busId === "BUS_0042" ? 9 + (i % 4) : 3 + (i % 3),
    aggressive_turning: busId === "BUS_0042" ? 5 + (i % 3) : 2,
    route_roughness: busId === "BUS_0042" ? 62 : 28,
    ambient_temp_c: 34 + (i % 4),
    pressure_psi: busId === "BUS_0042" ? 110 : 120,
    passenger_load_pct: 84,
    wear_rate: busId === "BUS_0042" ? 0.29 : 0.17
  }));
}

export function getStaticDemoResponse(endpoint, options = {}) {
  const path = endpoint.split("?")[0];
  let body = {};
  if (options.body && typeof options.body === "string") {
    try { body = JSON.parse(options.body); } catch (_) {}
  }

  if (path === "/depots") return DEMO_DEPOTS;
  if (path === "/buses") return DEMO_BUSES;
  if (path.startsWith("/buses/")) {
    const busId = path.split("/")[2];
    const bus = DEMO_BUSES.find(b => b.id === busId) || DEMO_BUSES[0];
    return {
      ...bus,
      tyres: ["FL", "FR", "RL", "RR", "RLL", "RRR"].map(pos => ({
        id: `T_${bus.id}_${pos}`,
        position: pos,
        brand: "Apollo",
        model: "EnduRace RA",
        size: "295/80 R22.5",
        condition: bus.id === "BUS_0042" && pos === "RR" ? "DEFECTIVE" : "GOOD",
        tread_depth_mm: bus.id === "BUS_0042" && pos === "RR" ? 2.8 : 9.4,
        health_class: bus.id === "BUS_0042" && pos === "RR" ? "Critical" : "Good",
        health_score: bus.id === "BUS_0042" && pos === "RR" ? 22 : 88,
        burst_risk: bus.id === "BUS_0042" && pos === "RR" ? 1 : 0,
        burst_probability: bus.id === "BUS_0042" && pos === "RR" ? 0.865 : 0.04,
        remaining_life_km: bus.id === "BUS_0042" && pos === "RR" ? 120 : 38000,
        replacement_required: bus.id === "BUS_0042" && pos === "RR"
      }))
    };
  }
  if (path === "/tyres") {
    const params = new URLSearchParams(endpoint.split("?")[1] || "");
    const busId = params.get("bus_id") || "BUS_0042";
    return getStaticDemoResponse(`/buses/${busId}`).tyres;
  }
  if (path === "/notifications") return DEMO_NOTIFICATIONS;
  if (path === "/inspection/history") {
    return [
      { id: "INSP_DEMO_001", bus_id: "BUS_0042", tyre_id: "T_BUS_0042_RR", tyre_position: "RR", classification: "DEFECTIVE", measured_tread_depth_mm: 2.8, confidence: 0.94, status_label: "CRITICAL REPLACEMENT", inspection_timestamp: new Date().toISOString() },
      { id: "INSP_DEMO_002", bus_id: "BUS_0001", tyre_id: "T_BUS_0001_FL", tyre_position: "FL", classification: "GOOD", measured_tread_depth_mm: 8.6, confidence: 0.91, status_label: "SAFE", inspection_timestamp: new Date().toISOString() }
    ];
  }
  if (path === "/inventory/availability") {
    return { total_tyres: 74, reserved_tyres: 7, available_tyres: 67, low_stock_alerts_count: 1, low_stock_items: [{ depot_id: "DEPOT_CHENNAI", brand: "Apollo", size: "295/80 R22.5", available: 0, min_level: 5 }] };
  }
  if (path.startsWith("/inventory/depots/")) {
    const depId = path.split("/")[3];
    const dep = DEMO_DEPOTS.find(d => d.id === depId) || DEMO_DEPOTS[1];
    return [{ id: `INV_${dep.id}_01`, depot_id: dep.id, tyre_brand: "Apollo", tyre_model: "EnduRace RA", tyre_size: "295/80 R22.5", tyre_type: "Tubeless Radial", condition: "NEW", total_quantity: dep.total_inventory, reserved_quantity: dep.total_inventory - dep.available_inventory, available_quantity: dep.available_inventory, min_stock_level: 4, status: dep.available_inventory > 0 ? "IN_STOCK" : "OUT_OF_STOCK" }];
  }
  if (path === "/replacements") {
    return [{ id: "REQ_20261218_0042_RR", source_depot_id: "DEPOT_CHENNAI", supplying_depot_id: "DEPOT_SALEM", bus_id: "BUS_0042", tyre_id_to_replace: "T_BUS_0042_RR", tyre_position: "RR", required_specs: "295/80 R22.5 Radial", reason: "Tread 2.8mm < 3.0mm legal minimum; XGBoost burst risk 86.5%.", risk_level: "CRITICAL", priority: "EMERGENCY", status: "PENDING_APPROVAL", created_at: new Date().toISOString() }];
  }
  if (path === "/transfers") {
    return [{ id: "TRF_DEMO_001", request_id: "REQ_20261218_0042_RR", source_depot_id: "DEPOT_SALEM", destination_depot_id: "DEPOT_CHENNAI", tracking_number: "TN-SLM-CHN-904", status: "IN_TRANSIT", carrier_info: "Inter-Depot Express Logistics", quantity: 1 }];
  }
  if (path === "/routes/hazards") return DEMO_HAZARDS;
  if (path === "/routes/calculate-with-hazards" || path === "/routes/calculate") {
    return {
      source: { display_name: body.source || "Chennai", latitude: 13.0827, longitude: 80.2707 },
      destination: { display_name: body.destination || "Coimbatore", latitude: 11.0168, longitude: 76.9558 },
      distance_km: 506.4,
      duration_hours: 8.6,
      polyline: [[13.0827, 80.2707], [12.5186, 78.2137], [11.6643, 78.1460], [11.1926, 77.2686], [11.0168, 76.9558]],
      hazard_analysis: { route_hazard_risk_score: 58, risk_rating: "MODERATE_HIGH", hazards_count: 2, corridor_summary: "NH44/NH544 corridor includes elevated thermal curve & flyover roadwork stretches.", hazards: DEMO_HAZARDS.slice(0, 2).map(h => ({ ...h, distance_from_route_km: 1.4 })) }
    };
  }
  if (path === "/routes/multi-trip/calculate") {
    const rt = Number(body.round_trips || 0);
    const ow = Number(body.one_way_trips || 0);
    const add = Number(body.additional_km || 0);
    const oneWay = 460;
    const total = oneWay * (rt * 2 + ow) + add;
    return { source: body.source || "Chennai", destination: body.destination || "Madurai", one_way_distance_km: oneWay, return_distance_km: oneWay, round_trips: rt, one_way_trips: ow, additional_km: add, total_planned_distance_km: total };
  }
  if (path === "/depots/nearby-compatible") {
    return {
      top_recommended_depot: { depot_id: "DEPOT_SALEM", depot_name: "Salem Highway Logistics Depot", latitude: 11.6643, longitude: 78.1460, distance_km: 279.5, estimated_transfer_hours: 5.6, compatible_stock_available: 16, recommendation_rank: 1, rationale: "Salem Highway Logistics Depot is 279.5 km away with 16 compatible tyres in stock." },
      all_depots_ranked: DEMO_DEPOTS.map((d, idx) => ({ depot_id: d.id, depot_name: d.name, latitude: d.latitude, longitude: d.longitude, is_local_depot: d.id === "DEPOT_CHENNAI", distance_km: idx * 95 + 10, compatible_stock_available: d.available_inventory, recommendation_rank: idx + 1, rationale: d.available_inventory > 0 ? `${d.available_inventory} compatible 295/80 R22.5 units in stock.` : "0 local stock available." }))
    };
  }
  if (path === "/maintenance/auto-evaluate") {
    return {
      bus_id: body.bus_id || "BUS_0042",
      results: [{
        tyre_id: "T_BUS_0042_RR",
        position: "RR",
        size: "295/80 R22.5",
        trigger_evaluation: { is_replacement_required: true, summary_reason: "Tread depth 2.8 mm < 3.0 mm statutory limit; XGBoost burst risk 86.5%." },
        compatible_depots: getStaticDemoResponse("/depots/nearby-compatible")
      }]
    };
  }
  if (path === "/meta-pattern/fleet-summary") {
    return {
      total_buses_analyzed: 50,
      pattern_distribution: { HIGHWAY_CRUISER: 18, CITY_STOP_AND_GO: 12, SEVERE_ROUGH_ROAD: 7, HIGH_THERMAL_STRESS: 8, ACCELERATED_WEAR: 5 },
      high_risk_vehicles_count: 9,
      maintenance_action_breakdown: { "IMMEDIATE ACTION": 3, "BEFORE NEXT JOURNEY": 4, "WITHIN 24 HOURS": 6, "WITHIN 7 DAYS": 11, "ROUTINE INSPECTION": 180, "NO CURRENT MAINTENANCE REQUIRED": 96 }
    };
  }
  if (path.includes("/behaviour-patterns")) {
    const busId = path.split("/")[2];
    const crit = busId === "BUS_0042";
    return {
      bus_id: busId,
      primary_pattern: crit ? "HIGH_THERMAL_STRESS" : "HIGHWAY_CRUISER",
      confidence_score: 0.92,
      pattern_description: crit ? "High ambient corridor heat (37.8°C) paired with heavy passenger loading (88%) induces carcass stress and accelerated wear." : "Long-distance inter-city cruising at sustained speeds with low braking frequency and steady tread decay.",
      aggression_score: crit ? 64.2 : 18.5,
      stress_index: crit ? 76.0 : 32.0,
      thermal_stress_level: crit ? "CRITICAL" : "MODERATE",
      roughness_exposure: crit ? "ROUGH" : "SMOOTH",
      braking_intensity: crit ? "FREQUENT_HARSH" : "GENTLE",
      metrics_30d: { avg_daily_distance_km: crit ? 440 : 380, avg_speed_kmh: crit ? 66 : 62, avg_ambient_temp_c: crit ? 37.8 : 32.4, avg_wear_rate: crit ? 0.28 : 0.17 }
    };
  }
  if (path.includes("/daily-analytics")) return buildDailyAnalytics(path.split("/")[2]);
  if (path === "/meta-pattern/analyze") {
    const crit = body.bus_id === "BUS_0042";
    return {
      bus_id: body.bus_id || "BUS_0042",
      risk_title: crit ? "Thermal Overload & High Burst Risk" : "Normal Operational Stability",
      risk_level: crit ? "CRITICAL" : "LOW",
      anomaly_score: crit ? 88.0 : 14.0,
      evidence_summary: crit ? "Correlated high ambient heat (>37°C) + passenger load (>80%) amplifies burst probability by 2.8x." : "Operating telemetry matches fleet baseline.",
      recommendation: crit ? "Schedule replacement before next highway departure and inspect cold PSI." : "Maintain routine scheduled inspections."
    };
  }
  if (path === "/maintenance/forecasts") {
    return ["FL", "FR", "RL", "RR", "RLL", "RRR"].map(pos => ({
      tyre_id: `T_BUS_0042_${pos}`,
      position: pos,
      brand: "Apollo",
      size: "295/80 R22.5",
      current_tread_mm: pos === "RR" ? 2.8 : 9.2,
      wear_rate_mm_1k: pos === "RR" ? 0.28 : 0.17,
      burst_risk_pct: pos === "RR" ? 86.5 : 4.2,
      days_to_3mm: pos === "RR" ? 0.0 : 82.4,
      days_to_rul_expiration: pos === "RR" ? 0.3 : 98.0,
      action_category: pos === "RR" ? "IMMEDIATE ACTION" : "NO CURRENT MAINTENANCE REQUIRED"
    }));
  }
  if (path === "/ml/model-status") {
    return {
      computer_vision_model: { name: "TyreFastResNet", framework: "PyTorch", status: "ONLINE", supports_gradcam: true, classes: ["GOOD", "DEFECTIVE"] },
      tabular_models: { algorithms: ["XGBoost", "LightGBM", "Random Forest"], status: "ONLINE", models_count: 6 }
    };
  }
  if (path === "/ml/evaluation") {
    return {
      computer_vision: { model_name: "TyreFastResNet", test_metrics: { accuracy: 0.8643, precision: 0.8824, recall: 0.871, f1_score: 0.8766, roc_auc: 0.9447, confusion_matrix: { true_negative: 107, false_positive: 18, false_negative: 20, true_positive: 135 } } },
      tabular_predictive_maintenance: {
        dataset_rows: 30000, train_rows: 22322, test_rows: 7678, feature_count: 51,
        models: {
          burst_risk_predictor: { algorithm: "XGBoost Classifier", accuracy: 0.9631, roc_auc: 0.9924, f1_score: 0.902 },
          rul_regressor: { algorithm: "LightGBM Regressor", mae_km: 4149.64, rmse_km: 5203.93, r2_score: 0.8571 },
          health_classifier: { algorithm: "LightGBM Classifier", accuracy: 0.7943, weighted_f1: 0.7924 },
          root_cause_classifier: { algorithm: "Random Forest Classifier", accuracy: 0.9344, weighted_f1: 0.9287 },
          maintenance_priority_classifier: { algorithm: "LightGBM Classifier", accuracy: 0.8599, weighted_f1: 0.861 },
          wear_rate_regressor: { algorithm: "Random Forest Regressor", mae: 0.0032, r2_score: 0.9939 }
        }
      }
    };
  }
  if (path === "/analytics/historical-risk") {
    return {
      metadata: { total_inspections_recorded: 52, total_replacements_logged: 14, total_alignment_audits: 19, total_road_incidents: 6 },
      brand_performance: [
        { brand: "Apollo", avg_wear_rate_mm_1000km: 0.174, avg_useful_life_km: 42500, failure_rate_pct: 3.5 },
        { brand: "Michelin", avg_wear_rate_mm_1000km: 0.142, avg_useful_life_km: 51000, failure_rate_pct: 1.8 },
        { brand: "MRF", avg_wear_rate_mm_1000km: 0.188, avg_useful_life_km: 39000, failure_rate_pct: 4.2 }
      ],
      root_causes: [
        { cause: "Under-Inflation Fatigue & Overheating", percentage: 38.4 },
        { cause: "Negative Camber / Toe Misalignment", percentage: 24.6 },
        { cause: "Pothole & Debris Impact", percentage: 19.2 },
        { cause: "Axle Overload", percentage: 11.5 }
      ]
    };
  }
  if (path === "/ai/status") return { is_live: false, model: "Grounded Expert Fallback (Static Preview)", description: "Connect FastAPI backend + GEMINI_API_KEY for live Google Gemini AI." };

  return [];
}
