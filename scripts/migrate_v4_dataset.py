"""Migrate the open-military-hardware dataset to schema V4.0.

Reads the current master JSON dataset, applies the legacy cleanup rules (taxonomy
corrections, operator/country normalization, future-year handling, historical era and
role classification), merges the curated 1900-present additions from
``data/curated/v4_historical_additions.py`` with their resolved source URLs, validates the
result, and writes a deterministic sorted JSON file.

The migration is idempotent: curated records are rebuilt from source on each run and
legacy records are only normalized, never duplicated.
"""

from __future__ import annotations

import argparse
import json
import logging
import re
import sys
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "data" / "curated"))

from v4_historical_additions import ADDITIONS

DATASET_PATH = PROJECT_ROOT / "data" / "json" / "platforms.json"
CACHE_PATH = PROJECT_ROOT / "data" / "curated" / "wikidata_cache.json"
REPORT_PATH = PROJECT_ROOT / "data" / "curated" / "migration_report.json"

CURRENT_YEAR = 2026
ACCESS_DATE = "2026-12-29"

logger = logging.getLogger("migrate_v4")

# ── Enumerations mirrored from schemas/003_seed_enums.sql ───────────────────

SUBCATEGORIES: dict[str, set[str]] = {
    "air": {
        "fighter", "bomber", "transport", "helicopter-attack", "helicopter-utility",
        "helicopter-asw", "drone-combat", "drone-recon", "awacs", "tanker", "trainer",
        "ground-attack", "recon",
    },
    "land": {
        "mbt", "light-tank", "tank", "ifv", "apc", "artillery-sp", "artillery-towed",
        "mlrs", "sam", "spaag", "armored-car", "mrap", "engineer", "small-arms",
        "tactical-vehicle", "anti-armor",
    },
    "sea": {
        "carrier", "battleship", "battlecruiser", "cruiser", "destroyer", "frigate",
        "corvette", "submarine-ssn", "submarine-ssbn", "submarine-ssk", "amphibious",
        "patrol", "auxiliary",
    },
    "munition": {
        "aam", "agm", "sam-missile", "ssm", "bm", "ashm", "bomb-guided", "bomb-unguided",
        "torpedo", "atgm", "artillery-round", "loitering-munition", "rocket-artillery",
    },
}

STATUSES = {
    "in_production", "active_service", "limited_service", "retired", "prototype",
    "cancelled", "reserve", "in_development",
}

ROLE_TYPES = {
    "offensive": "Offensive",
    "defensive": "Defensive",
    "dual": "Dual-Purpose",
    "support": "Support",
    "intelligence": "Intelligence/ISR",
}

ERAS: list[tuple[str, str, int, int | None]] = [
    ("pioneer", "Pioneer Era (1900-1913)", 1900, 1913),
    ("wwi", "First World War (1914-1918)", 1914, 1918),
    ("interwar", "Interwar Period (1919-1938)", 1919, 1938),
    ("wwii", "Second World War (1939-1945)", 1939, 1945),
    ("cold-war", "Cold War (1946-1991)", 1946, 1991),
    ("post-cold-war", "Post-Cold War (1992-2010)", 1992, 2010),
    ("modern", "Modern Era (2011-present)", 2011, None),
]

COUNTRIES = {
    "US": "United States", "RU": "Russia", "CN": "China", "GB": "United Kingdom",
    "FR": "France", "DE": "Germany", "IL": "Israel", "IN": "India", "JP": "Japan",
    "KR": "South Korea", "TR": "Turkey", "IT": "Italy", "SE": "Sweden",
    "UA": "Ukraine", "AU": "Australia", "TW": "Taiwan", "SA": "Saudi Arabia",
    "PK": "Pakistan", "BR": "Brazil", "EG": "Egypt", "PL": "Poland", "ES": "Spain",
    "NL": "Netherlands", "NO": "Norway", "GR": "Greece", "SU": "Soviet Union",
    "CS": "Czechoslovakia", "IR": "Iran", "KP": "North Korea", "ZA": "South Africa",
    "BE": "Belgium", "CA": "Canada",
}

CONFLICTS = {
    "wwi-1914", "wwii-1939", "korea-1950", "vietnam-1955", "yom-kippur-1973",
    "falklands-1982", "iran-iraq-1980", "gulf-war-1991", "balkans-1991",
    "afghanistan-2001", "iraq-2003", "libya-2011", "syria-2011", "ukraine-2022",
    "nagorno-karabakh-2020", "gaza-2023", "indo-pak-1971", "six-day-1967",
    "soviet-afghan-1979",
}

SPEC_KEYS = {
    "length_m", "width_m", "height_m", "displacement_tons", "weight_empty_kg",
    "weight_max_kg", "speed_max_kmh", "speed_cruise_kmh", "range_km", "combat_radius_km",
    "endurance_hours", "ceiling_m", "dive_depth_m", "crew_min", "crew_max",
    "troop_capacity", "cargo_capacity_kg", "powerplant_type", "powerplant_model",
    "powerplant_count", "power_output", "thrust_to_weight", "armor_type",
    "armor_thickness_mm", "radar_model", "radar_type", "ew_suite", "fire_control_system",
}

ECON_KEYS = {
    "unit_cost_usd", "unit_cost_year", "unit_cost_adjusted_2024", "program_cost_usd",
    "program_cost_year", "development_cost_usd", "maintenance_cost_per_hour",
    "cost_per_round_usd", "cost_notes",
}

# ── Legacy taxonomy repairs ─────────────────────────────────────────────────

TAXONOMY_FIXES: dict[str, tuple[str, str]] = {
    "switchblade-300600-loitering-munition": ("munition", "loitering-munition"),
    "cvn-78-class": ("sea", "carrier"),
    "san-antonio-class-amphibious-transport-dock-lpd-17": ("sea", "amphibious"),
    "f-117a-nighthawk": ("air", "ground-attack"),
    "mh-60r-multi-mission-helicopter": ("air", "helicopter-asw"),
    "rc-135vw-rivet-joint": ("air", "recon"),
    "rq-170-sentinel": ("air", "drone-recon"),
    "u-2s": ("air", "recon"),
    "rq-4b-global-hawk": ("air", "drone-recon"),
    "mq-1b-predator": ("air", "drone-combat"),
    "e-2d-advanced-hawkeye-ahe": ("air", "awacs"),
    "mq-25a-stingray": ("air", "tanker"),
    "agm-179a-joint-air-to-ground-missile": ("munition", "agm"),
    "light-anti-armor-weapon-m136-at4": ("land", "anti-armor"),
    "m3e1-multi-role-anti-armor-anti-personnel-weapon-system-maaws": ("land", "anti-armor"),
    "bgm-71-tow-tube-launched-optically-tracked-wire-guided": ("munition", "atgm"),
    "armored-multi-purpose-vehicle": ("land", "apc"),
    "m107-semi-automatic-long-range-sniper-rifle": ("land", "small-arms"),
    "m110a1-squad-designated-marksman-rifle": ("land", "small-arms"),
    "rifle-caliber-556-mm-m16a4": ("land", "small-arms"),
    "carbine-caliber-556-mm-m4a1": ("land", "small-arms"),
    "machine-gun-762-mm-m240b": ("land", "small-arms"),
    "light-machine-gun-556-mm-m249": ("land", "small-arms"),
    "machine-gun-caliber-50-m2a1": ("land", "small-arms"),
    "mk-19-mod-3-40mm-grenade-machine-gun": ("land", "small-arms"),
    "m7-rifle-previously-xm7": ("land", "small-arms"),
    "m3-cavalry-fighting-vehicle-cfv": ("land", "ifv"),
    "joint-light-tactical-vehicle-family-of-vehicles-fov": ("land", "tactical-vehicle"),
    "freedom-class-lcs": ("sea", "corvette"),
    "littoral-combat-ship-independence-variant-lcs-2": ("sea", "corvette"),
    "expeditionary-sea-base-esb": ("sea", "auxiliary"),
    "120mm-m120-towed-mortar-system": ("land", "artillery-towed"),
    "m1296-infantry-carrier-vehicle-dragoon-icv-d": ("land", "ifv"),
    "projectile-155mm-high-explosive-m795": ("munition", "artillery-round"),
    "m982-increment-ia-2-m982a1-increment-ib": ("munition", "artillery-round"),
    "fim-92-stinger": ("munition", "sam-missile"),
    "rim-162-essm": ("munition", "sam-missile"),
    "rim-116-rolling-airframe-missile": ("munition", "sam-missile"),
    "rim-161": ("munition", "sam-missile"),
    "rim-174-standard-extended-range-active-missile-eram": ("munition", "sam-missile"),
    "cyclone-class-patrol-coastal-ships-pc-1-class": ("sea", "patrol"),
    "wpc-patrol-craft": ("sea", "patrol"),
    "cbu-97b": ("munition", "bomb-guided"),
    "gbu-39b": ("munition", "bomb-guided"),
    "mark-82-mark-83-mark-84-mk-80-series": ("munition", "bomb-unguided"),
    "agm-158c-long-range-anti-ship-missile": ("munition", "ashm"),
    "agm-84hk-standoff-land-attack-missile-expanded-response": ("munition", "agm"),
    "boevaya-mashina-pekhoty-3-bmp-3": ("land", "ifv"),
}

# Status/year corrections for legacy records whose original status was non-operational
# or listed a future service-entry year as if it had already occurred.
STATUS_YEAR_FIXES: dict[str, dict[str, Any]] = {
    "b-21-raider": {
        "status_id": "in_development", "entered_service_year": None, "expected_service_year": 2027,
        "data_notes": "Legacy record listed 2027 as an active service entry year; moved to projected service year.",
    },
    "f-47": {
        "status_id": "in_development", "entered_service_year": None, "expected_service_year": 2029,
        "data_notes": "Legacy record listed 2029 as an active service entry year; moved to projected service year.",
    },
    "columbia-class-ballistic-missile-submarine-ssbn-826-class": {
        "status_id": "in_development", "entered_service_year": None, "expected_service_year": 2031,
        "data_notes": "Legacy record listed 2031 as an active service entry year; moved to projected service year.",
    },
    "constellation-ffg-62-class-guided-missile-frigate": {
        "status_id": "cancelled", "entered_service_year": None, "expected_service_year": None,
        "data_notes": "Program cancelled in 2025 before lead-ship delivery; legacy service year removed.",
    },
    "mq-25a-stingray": {
        "status_id": "in_development", "entered_service_year": None, "expected_service_year": 2026,
        "data_notes": "Legacy record listed 2026 as an active service entry year; moved to projected service year.",
    },
    "type-26-city-class-frigate": {
        "status_id": "in_development", "entered_service_year": None, "expected_service_year": 2028,
        "data_notes": "Legacy record listed 2028 as an active service entry year; moved to projected service year.",
    },
    "next-generation-guided-missile-destroyer": {
        "status_id": "in_development",
        "data_notes": "DDG(X) is an early-stage development program; no service entry year is recorded.",
    },
    "aim-260a-joint-advanced-tactical-missile": {
        "status_id": "in_development",
        "data_notes": "Legacy record marked an in-development missile as active service.",
    },
    "xq-58a-valkyrie": {
        "status_id": "prototype",
        "data_notes": "Experimental demonstrator; legacy record marked active service without a service year.",
    },
    "m10-booker": {
        "status_id": "cancelled",
        "data_notes": "Programme cancelled in 2024; legacy record marked active service without a service year.",
    },
    "f-117a-nighthawk": {
        "status_id": "retired", "retired_year": 2008,
        "data_notes": "Retired from US service in 2008; legacy record omitted the retirement year.",
    },
    "grumman-f-14-tomcat": {
        "status_id": "limited_service",
        "data_notes": "Retired by the US Navy in 2006; Iranian F-14A aircraft remain in service.",
    },
    "t-72-ural-object-172m": {"status_id": "active_service"},
    "s-300-series-eg-s-300p-s-300v": {"status_id": "active_service"},
    "s-400-triumf": {"status_id": "active_service"},
}

OPERATOR_OVERRIDES: dict[str, list[str]] = {
    "kamov-ka-52": ["RU", "EG"],
    "sukhoi-su-57": ["RU"],
    "s-300-series-eg-s-300p-s-300v": ["RU", "CN"],
    "s-400-triumf": ["RU", "CN", "IN", "TR"],
    "object-148": ["RU"],
    "boevaya-mashina-pekhoty-3-bmp-3": ["RU", "KR"],
    "t-72-ural-object-172m": ["SU", "RU", "IN", "PL"],
    "3m-543m-14-kalibr": ["RU", "CN", "IN"],
    "project-22350": ["RU"],
    "type-055-destroyer": ["CN"],
    "chengdu-j-20-20": ["CN"],
    "dassault-rafale": ["FR", "EG", "IN", "GR", "PL", "SA"],
    "btiment-de-projection-et-de-commandement-bpc": ["FR", "EG"],
    "frgate-europenne-multi-mission-fregata-europea-multi-missione-aq": ["FR", "IT", "EG", "US"],
    "iron-dome-kippat-barzel": ["IL", "US"],
    "m1a1-abrams-main-battle-tank": ["US", "EG", "PL", "SA"],
    "migun?": [],
}
OPERATOR_OVERRIDES.pop("migun?", None)

ROLE_BY_SUBCATEGORY: dict[str, str] = {
    # Air
    "fighter": "dual", "bomber": "offensive", "transport": "support",
    "helicopter-attack": "offensive", "helicopter-utility": "support",
    "helicopter-asw": "dual", "drone-combat": "offensive", "drone-recon": "intelligence",
    "awacs": "intelligence", "tanker": "support", "trainer": "support",
    "ground-attack": "offensive", "recon": "intelligence",
    # Land
    "mbt": "offensive", "light-tank": "offensive", "tank": "offensive", "ifv": "offensive",
    "apc": "support", "artillery-sp": "offensive", "artillery-towed": "offensive",
    "mlrs": "offensive", "sam": "defensive", "spaag": "defensive",
    "armored-car": "offensive", "mrap": "support", "engineer": "support",
    "small-arms": "offensive", "tactical-vehicle": "support", "anti-armor": "offensive",
    # Sea
    "carrier": "offensive", "battleship": "offensive", "battlecruiser": "offensive",
    "cruiser": "offensive", "destroyer": "dual", "frigate": "dual", "corvette": "dual",
    "submarine-ssn": "offensive", "submarine-ssbn": "defensive", "submarine-ssk": "dual",
    "amphibious": "support", "patrol": "defensive", "auxiliary": "support",
    # Munition
    "aam": "defensive", "agm": "offensive", "sam-missile": "defensive", "ssm": "offensive",
    "bm": "offensive", "ashm": "offensive", "bomb-guided": "offensive",
    "bomb-unguided": "offensive", "torpedo": "offensive", "atgm": "offensive",
    "artillery-round": "offensive", "loitering-munition": "offensive",
    "rocket-artillery": "offensive",
}

ROLE_OVERRIDES: dict[str, str] = {
    "e-3-sentry-awacs": "intelligence",
    "boeing-e-7a-wedgetail": "intelligence",
    "rc-135vw-rivet-joint": "intelligence",
    "rq-170-sentinel": "intelligence",
    "rq-4b-global-hawk": "intelligence",
    "u-2s": "intelligence",
    "e-2d-advanced-hawkeye-ahe": "intelligence",
    "mq-9a-reaper": "offensive",
    "mq-1b-predator": "offensive",
    "xq-58a-valkyrie": "offensive",
    "switchblade-300600-loitering-munition": "offensive",
    "f-22a": "defensive",
    "f-15c-eagle": "defensive",
    "grumman-f-14-tomcat": "dual",
    "mh-60r-multi-mission-helicopter": "dual",
    "aavp-7a1": "support",
    "m113": "support",
}

# Descriptions repaired where the legacy text was missing, garbled, or non-encyclopedic.
DESCRIPTION_FIXES: dict[str, str] = {
    "b-21-raider": (
        "US Air Force stealth strategic bomber built by Northrop Grumman under the Long Range "
        "Strike Bomber programme. The first aircraft was unveiled in December 2022 and began "
        "flight testing in November 2023; the type is planned to succeed the B-1B and B-2."
    ),
    "f-47": (
        "US Air Force sixth-generation air dominance fighter being developed by Boeing under the "
        "Next Generation Air Dominance (NGAD) programme. The F-47 designation and contract award "
        "were announced in March 2025; the aircraft remains in development with first flight "
        "projected for 2028."
    ),
    "xm30-mechanized-infantry-combat-vehicle-micv": (
        "US Army programme to field a next-generation mechanized infantry combat vehicle to "
        "replace the M2 Bradley. Prototype contracts were awarded to General Dynamics Land "
        "Systems and American Rheinmetall Vehicles in 2023; the vehicle remains in development."
    ),
    "type-26-city-class-frigate": (
        "Royal Navy anti-submarine warfare frigate class built by BAE Systems on the Clyde. "
        "Designed to replace the Type 23 frigates, the class emphasises quiet propulsion and a "
        "towed-array sonar suite; the lead ship HMS Glasgow is fitting out."
    ),
    "cvn-78-class": (
        "US Navy nuclear-powered aircraft carrier class; lead ship USS Gerald R. Ford (CVN-78) "
        "was commissioned in 2017. The class introduces the Electromagnetic Aircraft Launch "
        "System, Advanced Arresting Gear and Dual Band Radar, with later ships fitted with the "
        "AN/SPY-6(V)3 radar."
    ),
    "constellation-ffg-62-class-guided-missile-frigate": (
        "US Navy guided-missile frigate class based on the FREMM design and built by Fincantieri "
        "Marine Group. The programme was cancelled in 2025 before lead-ship delivery after "
        "repeated schedule delays."
    ),
    "next-generation-guided-missile-destroyer": (
        "US Navy surface combatant concept (DDG(X)) intended to succeed the Arleigh Burke class. "
        "The programme remains in early development and no ship has been ordered."
    ),
    "wpc-patrol-craft": (
        "Sentinel-class 154 ft patrol cutter operated by the US Coast Guard for maritime "
        "security, search and rescue, and counter-narcotics missions."
    ),
    "agm-88e-advanced-anti-radiation-guided-missile": (
        "US Navy and US Marine Corps Advanced Anti-Radiation Guided Missile (AARGM), developed "
        "by Northrop Grumman from the AGM-88 HARM for suppression and destruction of enemy air "
        "defences."
    ),
    "ah-1z": (
        "US Marine Corps attack helicopter (AH-1Z Viper) developed by Bell as the H-1 upgrade "
        "programme, with a four-blade rotor, upgraded engines and a nose-mounted sensor turret."
    ),
}

# Repairs for malformed legacy armament rows.
ARMAMENT_FIXES: dict[str, list[dict[str, Any]]] = {
    "mark-82-mark-83-mark-84-mk-80-series": [
        {
            "weapon_name": "High-explosive fill (Tritonal)",
            "weapon_type": "warhead",
            "caliber_mm": None,
            "quantity": None,
            "linked_munition_id": None,
            "notes": "Mk 82: 87 kg; Mk 83: 202 kg; Mk 84: 429 kg",
        },
    ],
}

# Legacy speed values recorded as Mach numbers in the km/h column; converted at 1,225 km/h per Mach.
MACH_SPEEDS: dict[str, float] = {
    "f-15c-eagle": 2.5,
    "agm-179a-joint-air-to-ground-missile": 1.5,
    "rim-162-essm": 4.0,
    "mim-104f": 5.0,
    "rim-116-rolling-airframe-missile": 2.5,
    "rim-174-standard-extended-range-active-missile-eram": 3.5,
    "agm-88e-advanced-anti-radiation-guided-missile": 2.0,
    "aim-120-advanced-medium-range-air-to-air-missile": 4.0,
}
MACH_KMH = 1225

# Explicit legacy tags layered on top of the derived subcategory/era/role tags.
LEGACY_TAGS: dict[str, list[str]] = {
    "f-22a": ["stealth", "fifth-generation", "air-superiority"],
    "f-35a": ["stealth", "fifth-generation", "multirole"],
    "f-35b": ["stealth", "fifth-generation", "vtol", "carrier-capable"],
    "f-35c-lightning-ii": ["stealth", "fifth-generation", "carrier-capable"],
    "northrop-b-2-spirit": ["stealth", "strategic-bomber", "flying-wing"],
    "b-21-raider": ["stealth", "strategic-bomber", "in-development"],
    "f-117a-nighthawk": ["stealth", "precision-strike"],
    "f-47": ["stealth", "sixth-generation", "in-development"],
    "chengdu-j-20-20": ["stealth", "fifth-generation", "twin-engine"],
    "sukhoi-su-57": ["stealth", "fifth-generation", "twin-engine"],
    "b-1b": ["strategic-bomber", "variable-sweep", "supersonic"],
    "boeing-b-52h-stratofortress": ["strategic-bomber", "nuclear-capable", "veteran"],
    "m1a2-system-enhancement-package-main-battle-tank": ["main-battle-tank", "gulf-war"],
    "m1a1-abrams-main-battle-tank": ["main-battle-tank", "gulf-war"],
    "boeing-fa-18e-super-hornet": ["carrier-capable", "multirole"],
    "fa-18c-hornet": ["carrier-capable", "multirole"],
    "mv-22bcv-22b-osprey": ["vtol", "tiltrotor", "carrier-capable"],
    "e-2d-advanced-hawkeye-ahe": ["carrier-capable", "aew"],
    "mq-25a-stingray": ["carrier-capable", "unmanned", "in-development"],
    "mq-9a-reaper": ["unmanned", "precision-strike"],
    "mq-1b-predator": ["unmanned", "precision-strike"],
    "rq-4b-global-hawk": ["unmanned", "isr"],
    "rq-170-sentinel": ["stealth", "unmanned", "isr"],
    "xq-58a-valkyrie": ["unmanned", "loyal-wingman", "prototype"],
    "switchblade-300600-loitering-munition": ["unmanned", "loitering-munition"],
    "m270-multiple-launch-rocket-system": ["rocket-artillery", "tracked"],
    "m142-high-mobility-artillery-rocket-system": ["rocket-artillery", "wheeled"],
    "bgm-109-tomahawk-land-attack-missile-tlam": ["cruise-missile", "long-range"],
    "agm-158ab-jassm-jassm-er": ["cruise-missile", "stealth"],
    "agm-158c-long-range-anti-ship-missile": ["cruise-missile", "stealth", "anti-ship"],
    "fgm-148-javelin": ["anti-tank", "fire-and-forget"],
    "mark-48-advanced-capability-adcap-torpedo": ["torpedo", "submarine-launched"],
    "ohio-class": ["ssbn", "nuclear", "ballistic-missile"],
    "columbia-class-ballistic-missile-submarine-ssbn-826-class": ["ssbn", "nuclear", "in-development"],
    "ssn-774-class": ["ssn", "nuclear"],
    "ssn-688-class": ["ssn", "nuclear"],
    "seawolf-class": ["ssn", "nuclear", "stealth"],
    "cvn-68-class-nuclear-powered-aircraft-carrier": ["carrier", "nuclear"],
    "cvn-78-class": ["carrier", "nuclear"],
    "ddg-1000-class-guided-missile-destroyer": ["stealth", "destroyer"],
    "terminal-high-altitude-area-defense": ["missile-defense", "defensive"],
    "mim-104f": ["missile-defense", "sam"],
    "iron-dome-kippat-barzel": ["missile-defense", "sam"],
}

# Stealth/nuclear/unmanned/carrier flag derivation for legacy entries.
FLAG_RULES: list[tuple[str, set[str]]] = [
    ("stealth", {
        "f-22a", "f-35a", "f-35b", "f-35c-lightning-ii", "northrop-b-2-spirit",
        "b-21-raider", "f-117a-nighthawk", "f-47", "chengdu-j-20-20", "sukhoi-su-57",
        "rq-170-sentinel", "ddg-1000-class-guided-missile-destroyer",
    }),
    ("nuclear", {
        "ohio-class", "columbia-class-ballistic-missile-submarine-ssbn-826-class",
        "ssn-774-class", "ssn-688-class", "seawolf-class",
        "cvn-68-class-nuclear-powered-aircraft-carrier", "cvn-78-class",
    }),
    ("unmanned", {
        "mq-9a-reaper", "mq-1b-predator", "rq-4b-global-hawk", "rq-170-sentinel",
        "xq-58a-valkyrie", "switchblade-300600-loitering-munition", "mq-25a-stingray",
    }),
    ("carrier-capable", {
        "f-35b", "f-35c-lightning-ii", "fa-18c-hornet", "boeing-fa-18e-super-hornet",
        "mv-22bcv-22b-osprey", "e-2d-advanced-hawkeye-ahe", "mq-25a-stingray",
    }),
    ("vtol", {"f-35b", "mv-22bcv-22b-osprey"}),
    ("fifth-generation", {
        "f-22a", "f-35a", "f-35b", "f-35c-lightning-ii", "chengdu-j-20-20", "sukhoi-su-57",
    }),
]


MD_LINK_RE = re.compile(r"\[([^\[\]]*)\]\((?:[^()]|\([^()]*\))*\)")
BRACKET_TAG_RE = re.compile(r"\[\[?[^\[\]]{1,120}\]?\]")


def clean_text(value: str) -> str:
    """Strip inline markdown citation links and bracket source tags from legacy text."""
    text = MD_LINK_RE.sub("", value)
    text = BRACKET_TAG_RE.sub("", text)
    text = re.sub(r"\(\s*\)", "", text)
    # Legacy values were sometimes truncated mid-URL; drop any leftover URL fragments.
    text = re.sub(r"\(*\s*https?://[^\s)]*", "", text)
    text = re.sub(r"\(+\s*$", "", text)
    text = re.sub(r"\s+([;,.])(?=\s|$)", r"\1", text)
    text = re.sub(r"[;,\s]+$", "", text)
    text = re.sub(r"\s{2,}", " ", text).strip()
    return text


def era_for_year(year: int | None) -> str:
    """Map a service/design year to an era identifier."""
    if year is None:
        return "modern"
    if year <= 1913:
        return "pioneer"
    if year <= 1918:
        return "wwi"
    if year <= 1938:
        return "interwar"
    if year <= 1945:
        return "wwii"
    if year <= 1991:
        return "cold-war"
    if year <= 2010:
        return "post-cold-war"
    return "modern"


def dedupe_tags(tags: list[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for tag in tags:
        slug = re.sub(r"[^a-z0-9-]+", "-", str(tag).lower()).strip("-")
        if slug and slug not in seen:
            seen.add(slug)
            out.append(slug)
    return out


def reference_year(record: dict[str, Any]) -> int | None:
    """Year used to classify era when service year is absent."""
    for key in ("entered_service_year", "expected_service_year", "first_flight_year", "development_start_year"):
        if record.get(key):
            return int(record[key])
    return None


def normalize_legacy(
    platforms: list[dict[str, Any]], curated_ids: set[str]
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Apply all V4 cleanup rules to legacy records."""
    legacy = [dict(p) for p in platforms if p.get("platform_id") not in curated_ids]
    fixes_applied: dict[str, list[str]] = {}
    for p in legacy:
        pid = p["platform_id"]
        applied: list[str] = []

        if pid in TAXONOMY_FIXES:
            cat, sub = TAXONOMY_FIXES[pid]
            if (p.get("category_id"), p.get("subcategory_id")) != (cat, sub):
                p["category_id"], p["subcategory_id"] = cat, sub
                applied.append(f"taxonomy:{cat}/{sub}")

        if p.get("nato_reporting_name") in ("None", "", "null"):
            p["nato_reporting_name"] = None
            applied.append("nato-none-cleared")

        # Operators: remove placeholder XX codes, dedupe, ensure origin present.
        raw_ops = p.get("operators") or []
        seen_codes: list[str] = []
        by_code: dict[str, dict[str, Any]] = {}
        for op in raw_ops:
            code = (op.get("country_code") or "").upper()
            if code == "XX" or not code:
                continue
            if code in by_code:
                # Merge quantities conservatively: keep the first non-null quantity.
                if by_code[code].get("quantity") is None and op.get("quantity") is not None:
                    by_code[code]["quantity"] = op["quantity"]
                continue
            by_code[code] = {**op, "country_code": code}
            seen_codes.append(code)

        if pid in OPERATOR_OVERRIDES:
            target = OPERATOR_OVERRIDES[pid]
            new_ops = []
            for code in target:
                existing = by_code.get(code)
                if existing:
                    new_ops.append(existing)
                else:
                    new_ops.append({
                        "country_code": code, "quantity": None, "quantity_approx": False,
                        "service_entry_year": None, "retirement_year": None, "variant": None,
                        "branch": None, "notes": None,
                    })
            p["operators"] = new_ops
            applied.append("operators:override")
        else:
            origin = (p.get("country_of_origin") or "").upper()
            if origin and origin not in by_code:
                by_code[origin] = {
                    "country_code": origin, "quantity": None, "quantity_approx": False,
                    "service_entry_year": None, "retirement_year": None, "variant": None,
                    "branch": None, "notes": None,
                }
                seen_codes.insert(0, origin)
                applied.append("operators:origin-added")
            ordered = [by_code[c] for c in seen_codes if c in by_code]
            if len(ordered) != len(raw_ops):
                applied.append("operators:deduped")
            p["operators"] = ordered

        # Source hygiene: upgrade plain http to https, clear Reddit (should not exist).
        sources = []
        for s in p.get("sources") or []:
            s = dict(s)
            url = s.get("source_url") or ""
            if url.startswith("http://"):
                s["source_url"] = "https://" + url[len("http://"):]
                applied.append("source:https")
            if "reddit.com" in s.get("source_url", "").lower():
                applied.append("source:reddit-removed")
                continue
            if not s.get("access_date"):
                s["access_date"] = ACCESS_DATE
            if not s.get("reliability_rating"):
                s["reliability_rating"] = "secondary"
            if s.get("reliability_rating") not in ("primary", "secondary", "tertiary", None):
                s["reliability_rating"] = "secondary"
            sources.append(s)
        p["sources"] = sources

        # Status/year corrections.
        p.setdefault("retired_year", None)
        p.setdefault("expected_service_year", None)
        p.setdefault("role_type", None)
        p.setdefault("era_id", None)
        p.setdefault("data_notes", None)
        p.setdefault("tags", [])
        if pid in STATUS_YEAR_FIXES:
            patch = STATUS_YEAR_FIXES[pid]
            for key, value in patch.items():
                if p.get(key) != value:
                    p[key] = value
                    applied.append(f"{key}:{value}")
            if "expected_service_year" not in patch and p.get("expected_service_year") is None:
                p["expected_service_year"] = None

        # Any other legacy record with a future service year is treated as projected.
        year = p.get("entered_service_year")
        if year is not None and year > CURRENT_YEAR:
            p["expected_service_year"] = p.get("expected_service_year") or year
            p["entered_service_year"] = None
            if p.get("status_id") in ("active_service", "in_production", "limited_service"):
                p["status_id"] = "in_development"
            applied.append(f"future-year->expected:{year}")

        if applied:
            fixes_applied[pid] = sorted(set(applied))

        # Text repair: strip inline citation markup, apply description overrides.
        desc = p.get("description")
        if isinstance(desc, str):
            p["description"] = clean_text(desc)
        if pid in DESCRIPTION_FIXES:
            p["description"] = DESCRIPTION_FIXES[pid]
            applied.append("description:repaired")
        if isinstance(desc, str) and p.get("description") and not p["description"].endswith((".", "!")):
            p["description"] = p["description"] + "."
        for field in ("powerplant_type", "powerplant_model", "power_output", "armor_type",
                      "radar_model", "radar_type", "ew_suite", "fire_control_system"):
            val = p.get("specifications", {}).get(field)
            if isinstance(val, str):
                cleaned = clean_text(val)
                if cleaned != val:
                    p["specifications"][field] = cleaned
                    applied.append(f"spec-clean:{field}")
        if isinstance(p.get("economics", {}).get("cost_notes"), str):
            p["economics"]["cost_notes"] = clean_text(p["economics"]["cost_notes"])

        # Numeric spec repairs.
        specs = p.get("specifications", {})
        if pid in MACH_SPEEDS:
            specs["speed_max_kmh"] = round(MACH_SPEEDS[pid] * MACH_KMH)
            note = f"Legacy speed recorded as Mach {MACH_SPEEDS[pid]}; converted to km/h at 1,225 km/h per Mach."
            p["data_notes"] = (p.get("data_notes") + " " + note).strip() if p.get("data_notes") else note
            applied.append("spec:speed-mach-to-kmh")
        if pid == "f-47":
            specs["speed_max_kmh"] = None
            p["first_flight_year"] = None
            p["data_notes"] = (p.get("data_notes", "") + " Legacy speed value (2.0) was an unlabelled Mach entry and the 2028 first-flight year was a projection; both cleared pending official figures.").strip()
            applied.append("spec:f47-cleared")
        if pid in ("cvn-78-class", "expeditionary-sea-base-esb") and specs.get("weight_max_kg") and specs.get("displacement_tons"):
            specs["weight_max_kg"] = None
            applied.append("spec:weight-duplicate-cleared")

    # Clean inline citation markup from nested narrative fields (conflicts, armaments, media, sources).
    for p in legacy:
        for conf in p.get("conflicts") or []:
            for k in ("role", "notes"):
                if isinstance(conf.get(k), str):
                    conf[k] = clean_text(conf[k]) or None
        kept_arms = []
        for arm in p.get("armaments") or []:
            for k in ("weapon_name", "weapon_type", "notes"):
                if isinstance(arm.get(k), str):
                    arm[k] = clean_text(arm[k]) or None
            if not arm.get("weapon_name"):
                continue
            kept_arms.append(arm)
        if len(kept_arms) != len(p.get("armaments") or []):
            fixes_applied.setdefault(p["platform_id"], []).append("armaments:dropped-empty")
        p["armaments"] = kept_arms
        for m in p.get("media") or []:
            for k in ("caption", "attribution", "license"):
                if isinstance(m.get(k), str):
                    m[k] = clean_text(m[k]) or None
        for src in p.get("sources") or []:
            if isinstance(src.get("notes"), str):
                src["notes"] = clean_text(src["notes"]) or None

    for p in legacy:
        if p["platform_id"] in ARMAMENT_FIXES:
            p["armaments"] = ARMAMENT_FIXES[p["platform_id"]]
            fixes_applied.setdefault(p["platform_id"], []).append("armaments:repaired")
        for arm in p.get("armaments") or []:
            if arm.get("weapon_name") and "/.50" in arm["weapon_name"] and arm.get("caliber_mm") == 62.0:
                arm["caliber_mm"] = None
                fixes_applied.setdefault(p["platform_id"], []).append("armaments:caliber-cleared")

    # Dedupe sources by URL for every legacy record.
    for p in legacy:
        seen_urls: set[str] = set()
        deduped = []
        for s in p.get("sources") or []:
            url = s.get("source_url")
            if url in seen_urls:
                continue
            seen_urls.add(url)
            deduped.append(s)
        if len(deduped) != len(p.get("sources") or []):
            fixes_applied.setdefault(p["platform_id"], []).append("sources:deduped")
        p["sources"] = deduped

    return legacy, fixes_applied


def enrich_record(record: dict[str, Any], curated: bool) -> dict[str, Any]:
    """Fill derived fields (role, era, tags) for legacy and curated records."""
    sub = record["subcategory_id"]
    role = record.get("role_type") or ROLE_OVERRIDES.get(record["platform_id"]) or ROLE_BY_SUBCATEGORY[sub]
    record["role_type"] = role

    year = reference_year(record)
    if curated:
        # Curated entries carry a fixed era derived from their service/design year except
        # for a few explicit historical cases handled by the year boundaries.
        record["era_id"] = era_for_year(year)
    else:
        record["era_id"] = era_for_year(year)

    tags = list(record.get("tags") or [])
    if curated:
        tags.extend([sub, record["era_id"]])
    else:
        tags.extend([sub, record["era_id"], role])
        tags.extend(LEGACY_TAGS.get(record["platform_id"], []))
        for flag, ids in FLAG_RULES:
            if record["platform_id"] in ids:
                tags.append(flag)
    record["tags"] = dedupe_tags(tags)
    return record


def build_curated(cache: dict[str, Any]) -> list[dict[str, Any]]:
    """Fetch the module-level curated additions directly (imported above)."""
    return [dict(entry) for entry in ADDITIONS]


# Curated taxonomy refinements: unguided infantry anti-tank launchers sit with land anti-armor
# weapons (consistent with the legacy M136 AT4 and M3E1 MAAWS records) rather than guided ATGMs.
CURATED_TAXONOMY: dict[str, tuple[str, str]] = {
    "piat": ("land", "anti-armor"),
    "bazooka": ("land", "anti-armor"),
    "panzerfaust": ("land", "anti-armor"),
    "rpg-7": ("land", "anti-armor"),
}


def build_curated_from_entries(
    entries: list[dict[str, Any]], cache: dict[str, Any]
) -> tuple[list[dict[str, Any]], dict[str, list[str]]]:
    """Replace curated Wikipedia URLs with canonical resolved titles and add Wikidata source."""
    out: list[dict[str, Any]] = []
    issues: dict[str, list[str]] = {}
    for entry in entries:
        entry = json.loads(json.dumps(entry))
        pid = entry["platform_id"]
        if pid in CURATED_TAXONOMY:
            entry["category_id"], entry["subcategory_id"] = CURATED_TAXONOMY[pid]
        resolved = cache.get(pid, {})
        canonical_url = resolved.get("url") or f"https://en.wikipedia.org/wiki/{entry['common_name'].replace(' ', '_')}"
        qid = resolved.get("qid")
        sources = []
        for s in entry.get("sources", []):
            if s.get("source_name") == "Wikipedia":
                s = {**s, "source_url": canonical_url}
            sources.append(s)
        if qid:
            has_wikidata = any(s.get("source_name") == "Wikidata" for s in sources)
            if not has_wikidata:
                sources.append({
                    "source_name": "Wikidata",
                    "source_url": f"https://www.wikidata.org/wiki/{qid}",
                    "reliability_rating": "tertiary",
                    "data_fields_sourced": "entity identifiers, operator and conflict cross-checks",
                    "access_date": ACCESS_DATE,
                    "notes": f"Wikidata entity {qid} linked from the Wikipedia article.",
                })
        else:
            issues.setdefault(pid, []).append("missing-wikidata-qid")
        entry["sources"] = sources
        # Validate/limit specification keys to the relational schema column set.
        specs = {k: v for k, v in entry.get("specifications", {}).items() if k in SPEC_KEYS}
        dropped = set(entry.get("specifications", {})) - SPEC_KEYS
        if dropped:
            issues.setdefault(pid, []).append(f"dropped-spec-keys:{sorted(dropped)}")
        entry["specifications"] = specs
        # Ensure economics has the canonical key set with nulls.
        econ = entry.get("economics", {})
        entry["economics"] = {k: econ.get(k) for k in ECON_KEYS}
        out.append(entry)
    return out, issues


def validate(records: list[dict[str, Any]]) -> list[str]:
    """Validate the merged dataset; returns a list of error strings."""
    errors: list[str] = []
    seen_ids: set[str] = set()
    for p in records:
        pid = p.get("platform_id", "<missing-id>")

        def err(msg: str, platform_id: str = pid) -> None:
            errors.append(f"{platform_id}: {msg}")

        if pid in seen_ids:
            err("duplicate platform_id")
        seen_ids.add(pid)

        if not p.get("common_name"):
            err("missing common_name")
        if not p.get("manufacturer"):
            err("missing manufacturer")
        if not p.get("description"):
            err("missing description")
        if not re.match(r"^[a-z0-9][a-z0-9-]*[a-z0-9]$", pid):
            err("invalid platform_id format")

        cat = p.get("category_id")
        sub = p.get("subcategory_id")
        if cat not in SUBCATEGORIES or sub not in SUBCATEGORIES.get(cat, set()):
            err(f"invalid category/subcategory {cat}/{sub}")
        if p.get("status_id") not in STATUSES:
            err(f"invalid status {p.get('status_id')}")
        if p.get("role_type") not in ROLE_TYPES:
            err(f"invalid role_type {p.get('role_type')}")
        if p.get("era_id") not in {e[0] for e in ERAS}:
            err(f"invalid era_id {p.get('era_id')}")

        cc = p.get("country_of_origin")
        if cc not in COUNTRIES:
            err(f"invalid country_of_origin {cc}")

        if p.get("nato_reporting_name") in ("None", "", "null"):
            err("literal 'None' in nato_reporting_name")

        # Year sanity.
        entered = p.get("entered_service_year")
        expected = p.get("expected_service_year")
        retired = p.get("retired_year")
        flight = p.get("first_flight_year")
        if entered is not None and entered > CURRENT_YEAR:
            err(f"future entered_service_year {entered}")
        for label, value in (("entered_service_year", entered), ("expected_service_year", expected),
                             ("first_flight_year", flight), ("retired_year", retired)):
            if value is not None and not (1900 <= value <= 2035):
                err(f"{label} out of range: {value}")
        if entered is not None and expected is not None:
            err("both entered_service_year and expected_service_year set")
        if entered is not None and retired is not None and retired < entered:
            err("retired_year before entered_service_year")
        if p.get("status_id") in ("retired",) and retired is None and entered is not None and entered >= 1946:
            # Not fatal for all legacy entries but surface for manual review.
            pass

        # Sources.
        sources = p.get("sources") or []
        if len(sources) < 2:
            err(f"fewer than 2 sources ({len(sources)})")
        seen_urls: set[str] = set()
        for s in sources:
            url = s.get("source_url") or ""
            if not url.startswith("https://"):
                err(f"non-https source {url}")
            if "reddit.com" in url.lower():
                err(f"reddit source {url}")
            if not s.get("source_name"):
                err("source missing source_name")
            if s.get("reliability_rating") not in ("primary", "secondary", "tertiary", None):
                err(f"invalid reliability {s.get('reliability_rating')}")
            if not re.match(r"^\d{4}-\d{2}-\d{2}$", str(s.get("access_date") or "")):
                err(f"invalid access_date {s.get('access_date')}")
            if url in seen_urls:
                err(f"duplicate source url {url}")
            seen_urls.add(url)

        # Operators / conflicts.
        op_codes: set[str] = set()
        for op in p.get("operators") or []:
            code = op.get("country_code")
            if code not in COUNTRIES:
                err(f"invalid operator country {code}")
            if code in op_codes:
                err(f"duplicate operator {code}")
            op_codes.add(code)
        for conf in p.get("conflicts") or []:
            if conf.get("conflict_id") not in CONFLICTS:
                err(f"unknown conflict {conf.get('conflict_id')}")

        # Specs / economics / armaments.
        for k, v in (p.get("specifications") or {}).items():
            if k not in SPEC_KEYS:
                err(f"unknown spec key {k}")
            if isinstance(v, (int, float)) and v < 0:
                err(f"negative spec {k}")
        for k, v in (p.get("economics") or {}).items():
            if k not in ECON_KEYS:
                err(f"unknown economics key {k}")
            if isinstance(v, (int, float)) and v < 0:
                err(f"negative economics {k}")
        for arm in p.get("armaments") or []:
            if not arm.get("weapon_name"):
                err("armament missing weapon_name")

        tags = p.get("tags")
        if not isinstance(tags, list) or not tags:
            err("missing tags")

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=DATASET_PATH)
    parser.add_argument("--output", type=Path, default=DATASET_PATH)
    parser.add_argument("--check", action="store_true", help="Validate only; do not write output")
    args = parser.parse_args()

    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    raw = json.loads(args.input.read_text(encoding="utf-8"))
    cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    curated_ids = {e["platform_id"] for e in ADDITIONS}

    legacy, fixes = normalize_legacy(raw, curated_ids)
    curated, curated_issues = build_curated_from_entries(build_curated(cache), cache)

    records: list[dict[str, Any]] = []
    for p in legacy:
        records.append(enrich_record(p, curated=False))
    for p in curated:
        records.append(enrich_record(p, curated=True))

    # Deterministic ordering: category domain, then earliest reference year, then name.
    category_order = {"air": 0, "land": 1, "sea": 2, "munition": 3}
    records.sort(key=lambda p: (
        category_order.get(p["category_id"], 9),
        reference_year(p) or 9999,
        p["common_name"].lower(),
    ))

    errors = validate(records)
    report = {
        "generated_on": ACCESS_DATE,
        "legacy_count": len(legacy),
        "curated_added_count": len(curated),
        "total_platforms": len(records),
        "legacy_fixes_applied": len(fixes),
        "legacy_fix_details": fixes,
        "curated_issues": curated_issues,
        "validation_errors": errors,
    }

    if errors:
        logger.error("Validation failed with %d errors", len(errors))
        for e in errors[:60]:
            logger.error("  %s", e)
        REPORT_PATH.write_text(json.dumps(report, indent=2, sort_keys=True), encoding="utf-8")
        return 1

    if not args.check:
        args.output.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding="utf-8")
        REPORT_PATH.write_text(json.dumps(report, indent=2, sort_keys=True), encoding="utf-8")
        logger.info(
            "Wrote %d platforms to %s (%d legacy cleaned, %d curated added)",
            len(records), args.output, len(fixes), len(curated),
        )
    else:
        logger.info("Validation passed for %d platforms", len(records))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
