"""
Fleet Command AI - Database Seeder
Populates initial depots, inventory levels, users, and fleet buses from Bus_Details.csv.
"""
import pandas as pd
from datetime import datetime
import hashlib
from backend.app.models.database import engine, Base, SessionLocal
from backend.app.models.entities import (
    User, Depot, Bus, Tyre, DepotInventory, ReplacementRequest, Notification
)

def hash_password(password: str) -> str:
    # Use standard SHA-256 with salt for secure password hashing
    salt = "fleet_command_secure_salt_2026"
    return hashlib.sha256((password + salt).encode('utf-8')).hexdigest()

def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    # Check if already seeded
    if db.query(Depot).count() > 0:
        print("Database already contains records. Skipping seed.")
        db.close()
        return

    print("Seeding Fleet Command AI database...")

    # 1. Seed Users across all 5 roles
    users_data = [
        {"email": "admin@fleetcommand.ai", "name": "Chief Operations Director", "role": "Admin", "depot_id": None},
        {"email": "fleet@fleetcommand.ai", "name": "State Fleet Safety Manager", "role": "Fleet Manager", "depot_id": None},
        {"email": "chennai@fleetcommand.ai", "name": "K. Ramanathan (Chennai Depot Mgr)", "role": "Depot Manager", "depot_id": "DEPOT_CHENNAI"},
        {"email": "coimbatore@fleetcommand.ai", "name": "M. Suresh (Coimbatore Depot Mgr)", "role": "Depot Manager", "depot_id": "DEPOT_COIMBATORE"},
        {"email": "inspector@fleetcommand.ai", "name": "A. David (Certified Tyre Inspector)", "role": "Inspector", "depot_id": "DEPOT_CHENNAI"},
        {"email": "tech@fleetcommand.ai", "name": "V. Murugan (Master Wheel Technician)", "role": "Technician", "depot_id": "DEPOT_CHENNAI"}
    ]
    for u in users_data:
        user = User(
            email=u["email"],
            hashed_password=hash_password("admin123"),
            full_name=u["name"],
            role=u["role"],
            depot_id=u["depot_id"]
        )
        db.add(user)

    # 2. Seed Strategic Multi-Depots
    depots = [
        Depot(
            id="DEPOT_CHENNAI",
            name="Chennai Central Fleet Depot",
            address="Grand Southern Trunk Rd, Guindy, Chennai, Tamil Nadu 600032",
            latitude=13.0827,
            longitude=80.2707,
            contact_number="+91 44 2235 9001",
            manager_name="K. Ramanathan",
            operating_status="ACTIVE",
            storage_capacity=600
        ),
        Depot(
            id="DEPOT_SALEM",
            name="Salem Highway Logistics Depot",
            address="NH-44 Bypass Junction, Salem, Tamil Nadu 636005",
            latitude=11.6643,
            longitude=78.1460,
            contact_number="+91 427 244 8810",
            manager_name="S. Venkatesh",
            operating_status="ACTIVE",
            storage_capacity=450
        ),
        Depot(
            id="DEPOT_TRICHY",
            name="Tiruchirappalli Central Transit Depot",
            address="Collector Office Road, Cantonment, Tiruchirappalli, Tamil Nadu 620001",
            latitude=10.7905,
            longitude=78.7047,
            contact_number="+91 431 241 5520",
            manager_name="P. Balasubramanian",
            operating_status="ACTIVE",
            storage_capacity=400
        ),
        Depot(
            id="DEPOT_COIMBATORE",
            name="Coimbatore Western Express Depot",
            address="Avinashi Road, Peelamedu, Coimbatore, Tamil Nadu 641004",
            latitude=11.0168,
            longitude=76.9558,
            contact_number="+91 422 257 3340",
            manager_name="M. Suresh",
            operating_status="ACTIVE",
            storage_capacity=500
        ),
        Depot(
            id="DEPOT_MADURAI",
            name="Madurai Southern Gateway Depot",
            address="Mattuthavani Integrated Bus Terminal, Madurai, Tamil Nadu 625007",
            latitude=9.9252,
            longitude=78.1198,
            contact_number="+91 452 258 7760",
            manager_name="R. Anbazhagan",
            operating_status="ACTIVE",
            storage_capacity=450
        ),
        Depot(
            id="DEPOT_BANGALORE",
            name="Bengaluru Inter-State Terminal Depot",
            address="Hosur Road, Electronic City, Bengaluru, Karnataka 560100",
            latitude=12.9716,
            longitude=77.5946,
            contact_number="+91 80 2852 9900",
            manager_name="C. Mohan",
            operating_status="ACTIVE",
            storage_capacity=550
        )
    ]
    for d in depots:
        db.add(d)

    # 3. Seed Depot Tyre Inventories
    # NOTE: Chennai Central Depot intentionally has 0 available 295/80 R22.5 tyres
    # to demonstrate the required pre-departure inter-depot shortage & alternative depot search!
    inventories = [
        # Chennai: 0 stock for main 295/80 R22.5 (stock shortage scenario)
        DepotInventory(
            id="INV_CHN_001", depot_id="DEPOT_CHENNAI", tyre_brand="Apollo", tyre_model="EnduRace RA",
            tyre_size="295/80 R22.5", tyre_type="Tubeless Radial", total_quantity=2, reserved_quantity=2,
            available_quantity=0, min_stock_level=5
        ),
        # Salem: High stock along Chennai-Coimbatore route (Proximity match)
        DepotInventory(
            id="INV_SLM_001", depot_id="DEPOT_SALEM", tyre_brand="Apollo", tyre_model="EnduRace RA",
            tyre_size="295/80 R22.5", tyre_type="Tubeless Radial", total_quantity=18, reserved_quantity=2,
            available_quantity=16, min_stock_level=4
        ),
        # Trichy: Alternative nearby stock
        DepotInventory(
            id="INV_TRC_001", depot_id="DEPOT_TRICHY", tyre_brand="Bridgestone", tyre_model="R156 Highway",
            tyre_size="295/80 R22.5", tyre_type="Tubeless Radial", total_quantity=12, reserved_quantity=1,
            available_quantity=11, min_stock_level=3
        ),
        # Coimbatore: Destination depot stock
        DepotInventory(
            id="INV_CBE_001", depot_id="DEPOT_COIMBATORE", tyre_brand="MRF", tyre_model="Steel Muscle S3C4",
            tyre_size="295/80 R22.5", tyre_type="Tubeless Radial", total_quantity=14, reserved_quantity=0,
            available_quantity=14, min_stock_level=4
        ),
        # Madurai stock
        DepotInventory(
            id="INV_MDU_001", depot_id="DEPOT_MADURAI", tyre_brand="Apollo", tyre_model="EnduRace RA",
            tyre_size="295/80 R22.5", tyre_type="Tubeless Radial", total_quantity=8, reserved_quantity=0,
            available_quantity=8, min_stock_level=2
        ),
        # Bangalore stock
        DepotInventory(
            id="INV_BLR_001", depot_id="DEPOT_BANGALORE", tyre_brand="Michelin", tyre_model="X Multiway 3D",
            tyre_size="295/80 R22.5", tyre_type="Tubeless Radial", total_quantity=20, reserved_quantity=2,
            available_quantity=18, min_stock_level=5
        )
    ]
    for inv in inventories:
        db.add(inv)

    # 4. Seed Fleet Buses & 6 Tyres per bus
    bus_csv_path = "Bus_Details.csv"
    if pd.io.common.file_exists(bus_csv_path):
        df_buses = pd.read_csv(bus_csv_path, nrows=50) # Seed first 50 active fleet buses
    else:
        df_buses = pd.DataFrame([
            {"bus_id": f"BUS_{i:04d}", "bus_type": "Volvo AC", "bus_age_months": 24, "total_distance_km": 150000}
            for i in range(1, 51)
        ])

    positions = ["FL", "FR", "RL", "RR", "RLL", "RRR"]

    for _, row in df_buses.iterrows():
        b_id = str(row["bus_id"])
        depot_assigned = "DEPOT_CHENNAI" if int(b_id[-2:]) % 2 == 0 else "DEPOT_COIMBATORE"

        bus = Bus(
            id=b_id,
            bus_type=str(row.get("bus_type", "Volvo AC")),
            bus_age_months=int(row.get("bus_age_months", 24)),
            total_distance_km=float(row.get("total_distance_km", 120000.0)),
            avg_daily_distance=float(row.get("avg_daily_distance", 420.0)),
            current_depot_id=depot_assigned,
            readiness_status="READY FOR AUTHORIZED DISPATCH"
        )
        db.add(bus)

        # Create all 6 tyres for this bus
        for pos in positions:
            # Special test case for BUS_0042 (The Mandatory Test Scenario: Chennai -> Coimbatore 500 km)
            if b_id == "BUS_0042" and pos == "RR":
                tyre = Tyre(
                    id=f"T_{b_id}_{pos}",
                    bus_id=b_id,
                    position=pos,
                    brand="Apollo",
                    model="EnduRace RA",
                    size="295/80 R22.5",
                    condition="DEFECTIVE", # Critical Defect
                    tread_depth_mm=2.8,   # Below 3.0mm legal critical minimum
                    health_class="Critical",
                    health_score=22.0,
                    burst_risk=1,         # Burst Risk Flagged
                    burst_probability=86.5,
                    remaining_life_km=120.0, # 120 km RUL vs 500 km route!
                    wear_rate=0.22,
                    maintenance_priority="Urgent",
                    replacement_required=True
                )
                bus.readiness_status = "NOT READY FOR AUTHORIZED DISPATCH"
                bus.safety_hold_reason = "Safety Hold: Position RR tyre (T_BUS_0042_RR) has critical tread wear (2.8mm) and predicted RUL of 120km."
            else:
                tyre = Tyre(
                    id=f"T_{b_id}_{pos}",
                    bus_id=b_id,
                    position=pos,
                    brand="Apollo",
                    model="EnduRace RA",
                    size="295/80 R22.5",
                    condition="GOOD",
                    tread_depth_mm=9.5,
                    health_class="Good",
                    health_score=88.0,
                    burst_risk=0,
                    burst_probability=3.5,
                    remaining_life_km=38000.0,
                    wear_rate=0.18,
                    maintenance_priority="Low",
                    replacement_required=False
                )
            db.add(tyre)

    # 5. Add initial system notification
    notif = Notification(
        title="Fleet Command AI Initialized",
        message="System online. Vision inspection models and tabular predictive maintenance engines active across 6 depots.",
        category="SYSTEM",
        priority="LOW"
    )
    db.add(notif)

    db.commit()
    db.close()
    print("Database seeding successfully completed!")

if __name__ == "__main__":
    seed_database()
