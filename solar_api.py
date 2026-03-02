import numpy as np
import pandas as pd
import pvlib
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="PV Modeler API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["POST"],
    allow_headers=["*"],
)


class SimulateRequest(BaseModel):
    lat: float
    lon: float
    tilt: float = 30.0
    azimuth: float = 180.0
    panel_area: float = 2.278       # m²
    panel_eta: float = 22.0         # % STC efficiency
    panel_beta: float = -0.0034     # %/°C temperature coefficient
    panel_noct: float = 43.0        # °C nominal operating cell temp
    n_panels: int = 20
    pr: float = 0.80                # performance ratio (wiring, inverter, soiling…)


@app.post("/api/simulate")
def simulate(req: SimulateRequest):
    # ── 1. Fetch TMY data from PVGIS ────────────────────────────────────────────
    try:
        # pvlib >= 0.13: returns (data, meta); meta contains inputs + months_selected
        tmy, meta = pvlib.iotools.get_pvgis_tmy(
            req.lat, req.lon, map_variables=True
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"PVGIS error: {e}")

    altitude = meta.get("inputs", {}).get("location", {}).get("elevation", 0)

    # ── 2. Solar position ────────────────────────────────────────────────────────
    location = pvlib.location.Location(req.lat, req.lon, altitude=altitude)
    solpos = location.get_solarposition(tmy.index)

    # ── 3. Plane-of-array irradiance (Perez transposition) ──────────────────────
    dni_extra = pvlib.irradiance.get_extra_radiation(tmy.index)
    airmass = location.get_airmass(solar_position=solpos)["airmass_relative"]
    poa = pvlib.irradiance.get_total_irradiance(
        surface_tilt=req.tilt,
        surface_azimuth=req.azimuth,
        solar_zenith=solpos["apparent_zenith"],
        solar_azimuth=solpos["azimuth"],
        dni=tmy["dni"],
        ghi=tmy["ghi"],
        dhi=tmy["dhi"],
        model="perez",
        dni_extra=dni_extra,
        airmass=airmass,
    )
    poa_global = poa["poa_global"].fillna(0).clip(lower=0)

    # ── 4. Cell temperature (NOCT model) ────────────────────────────────────────
    wind_speed = tmy.get("wind_speed", pd.Series(1.0, index=tmy.index))
    temp_cell = pvlib.temperature.noct_sam(
        poa_global=poa_global,
        temp_air=tmy["temp_air"],
        wind_speed=wind_speed,
        noct=req.panel_noct,
        module_efficiency=req.panel_eta / 100,
    )

    # ── 5. Hourly AC energy (kWh) ────────────────────────────────────────────────
    eta_ref = req.panel_eta / 100
    eta_cell = eta_ref * (1 + req.panel_beta * (temp_cell - 25))
    p_dc_w = poa_global * req.panel_area * req.n_panels * eta_cell
    p_ac_w = p_dc_w * req.pr
    e_ac_kwh = (p_ac_w / 1000).clip(lower=0)   # W → kWh for each hour

    # ── 6. Monthly aggregation ───────────────────────────────────────────────────
    month = tmy.index.month
    monthly_kwh = e_ac_kwh.groupby(month).sum().reindex(range(1, 13), fill_value=0)
    monthly_ghi = (tmy["ghi"] / 1000).groupby(month).sum().reindex(range(1, 13), fill_value=0)
    monthly_tamb = tmy["temp_air"].groupby(month).mean().reindex(range(1, 13), fill_value=0)

    return {
        "monthly_kwh": np.round(monthly_kwh.values, 1).tolist(),
        "monthly_ghi": np.round(monthly_ghi.values, 1).tolist(),
        "monthly_tamb": np.round(monthly_tamb.values, 1).tolist(),
        "annual_kwh": round(float(monthly_kwh.sum()), 1),
    }


if __name__ == "__main__":
    uvicorn.run("solar_api:app", host="0.0.0.0", port=8000, reload=True)
