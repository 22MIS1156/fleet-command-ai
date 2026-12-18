"""
Fleet Command AI - Multi-Depot Discovery & Inventory Proximity Service
Finds alternative depots based on route proximity, tyre size compatibility, and live stock.
"""
import math
from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy.orm import Session
from backend.app.models.entities import Depot, DepotInventory
from backend.app.services.route_service import haversine_distance_km

class DepotService:
    def get_all_depots(self, db: Session, active_only: bool = False):
        query = db.query(Depot)
        if active_only:
            query = query.filter(Depot.operating_status == "ACTIVE")
        return query.all()

    def get_depot_by_id(self, db: Session, depot_id: str) -> Optional[Depot]:
        return db.query(Depot).filter(Depot.id == depot_id).first()

    def find_alternative_depots(
        self,
        db: Session,
        current_depot_id: str,
        required_tyre_size: str,
        route_polyline: List[List[float]] = None,
        source_coords: Tuple[float, float] = None,
        dest_coords: Tuple[float, float] = None,
        min_quantity: int = 1
    ) -> List[Dict[str, Any]]:
        """
        Searches all depots (except current depot) for compatible available stock,
        ranked by proximity to the journey route and available inventory.
        """
        depots = db.query(Depot).filter(
            Depot.id != current_depot_id,
            Depot.operating_status == "ACTIVE"
        ).all()

        results = []

        for dep in depots:
            # Query compatible available inventory in this depot
            matching_inv = db.query(DepotInventory).filter(
                DepotInventory.depot_id == dep.id,
                DepotInventory.tyre_size == required_tyre_size,
                DepotInventory.available_quantity >= min_quantity
            ).all()

            available_stock = sum(inv.available_quantity for inv in matching_inv)
            if available_stock <= 0:
                continue

            # Calculate route proximity distance
            min_dist_to_route = 9999.0
            if route_polyline and len(route_polyline) > 0:
                for pt in route_polyline:
                    d = haversine_distance_km(dep.latitude, dep.longitude, pt[0], pt[1])
                    if d < min_dist_to_route:
                        min_dist_to_route = d
            elif source_coords:
                min_dist_to_route = haversine_distance_km(dep.latitude, dep.longitude, source_coords[0], source_coords[1])
            else:
                min_dist_to_route = 50.0

            # Estimated transfer time (45 km/h inter-depot logistics)
            est_transfer_hours = round(max(0.5, min_dist_to_route / 45.0), 1)

            results.append({
                "depot_id": dep.id,
                "depot_name": dep.name,
                "address": dep.address,
                "latitude": dep.latitude,
                "longitude": dep.longitude,
                "contact_number": dep.contact_number,
                "manager_name": dep.manager_name,
                "compatible_stock_available": available_stock,
                "inventory_items": [
                    {
                        "inventory_id": inv.id,
                        "brand": inv.tyre_brand,
                        "model": inv.tyre_model,
                        "size": inv.tyre_size,
                        "condition": inv.condition,
                        "available_quantity": inv.available_quantity
                    } for inv in matching_inv
                ],
                "distance_from_route_km": round(min_dist_to_route, 1),
                "estimated_transfer_hours": est_transfer_hours,
                "recommendation_rank": 0 # Will sort below
            })

        # Rank: Nearest to route first, then highest available stock
        results.sort(key=lambda x: (x["distance_from_route_km"], -x["compatible_stock_available"]))
        for rank, r in enumerate(results, 1):
            r["recommendation_rank"] = rank

        return results

depot_service = DepotService()
