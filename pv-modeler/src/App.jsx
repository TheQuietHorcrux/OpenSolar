import { useState, useCallback } from "react";

// ─── Panel database ───────────────────────────────────────────────────────────
const PANEL_DB = [
  { id: "ja_jam72s30_550", brand: "JA Solar", model: "JAM72S30-550/MR", pmax: 550, area: 2.278, eta: 21.3, beta: -0.0035, noct: 45 },
  { id: "longi_hi_mo6_570", brand: "LONGi", model: "Hi-MO 6 LR5-72HTH-570M", pmax: 570, area: 2.278, eta: 22.0, beta: -0.0034, noct: 43 },
  { id: "canadian_hiku7_600", brand: "Canadian Solar", model: "HiKu7 CS7N-600MS", pmax: 600, area: 2.559, eta: 21.6, beta: -0.0034, noct: 45 },
  { id: "sunpower_maxeon6_440", brand: "SunPower", model: "Maxeon 6 AC-440", pmax: 440, area: 2.067, eta: 22.8, beta: -0.0029, noct: 40 },
  { id: "risen_titan_650", brand: "Risen Energy", model: "RSM132-8-650BMDG", pmax: 650, area: 2.953, eta: 22.0, beta: -0.0034, noct: 43 },
  { id: "trina_vertex_670", brand: "Trina Solar", model: "Vertex TSM-DE21C 670W", pmax: 670, area: 2.953, eta: 22.7, beta: -0.0034, noct: 43 },
  { id: "generic_250", brand: "Genérico", model: "Panel policristalino 250W", pmax: 250, area: 1.638, eta: 15.3, beta: -0.0045, noct: 47 },
];

const MONTHS = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

// ─── Geocoding via Nominatim ──────────────────────────────────────────────────
async function geocode(location) {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(location)}&format=json&limit=1`;
  const res = await fetch(url, { headers: { "Accept-Language": "es" } });
  const data = await res.json();
  if (!data.length) throw new Error("Ubicación no encontrada");
  return {
    lat: parseFloat(data[0].lat),
    lon: parseFloat(data[0].lon),
    name: data[0].display_name.split(",").slice(0, 2).join(", "),
  };
}

// ─── Bar chart component ──────────────────────────────────────────────────────
function BarChart({ data, color }) {
  const max = Math.max(...data);
  return (
    <div style={{ display:"flex", alignItems:"flex-end", gap:4, height:140, padding:"0 4px" }}>
      {data.map((v, i) => (
        <div key={i} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:4 }}>
          <span style={{ fontSize:10, color:"#94a3b8", fontFamily:"'Space Mono',monospace" }}>
            {v >= 1000 ? `${(v/1000).toFixed(1)}k` : Math.round(v)}
          </span>
          <div style={{
            width:"100%", background: color,
            height: max > 0 ? `${(v/max)*100}px` : 2,
            borderRadius:"3px 3px 0 0",
            transition:"height 0.6s cubic-bezier(.22,1,.36,1)",
            opacity: 0.75 + (v/max)*0.25,
          }}/>
          <span style={{ fontSize:9, color:"#64748b", fontFamily:"'Space Mono',monospace" }}>{MONTHS[i]}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function PVModeler() {
  const [location, setLocation] = useState("");
  const [panelId, setPanelId] = useState(PANEL_DB[1].id);
  const [nPanels, setNPanels] = useState(20);
  const [tilt, setTilt] = useState(30);
  const [azimuth, setAzimuth] = useState(180);
  const [pr, setPr] = useState(0.80);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const panel = PANEL_DB.find(p => p.id === panelId);

  const run = useCallback(async () => {
    if (!location.trim()) return;
    setLoading(true); setError(null); setResult(null);
    try {
      const geo = await geocode(location);
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lat: geo.lat,
          lon: geo.lon,
          tilt,
          azimuth,
          panel_area: panel.area,
          panel_eta: panel.eta,
          panel_beta: panel.beta,
          panel_noct: panel.noct,
          n_panels: nPanels,
          pr,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Error del servidor (${res.status})`);
      }
      const data = await res.json();
      const peakKw = (panel.pmax * nPanels) / 1000;
      setResult({ geo, peakKw, ...data });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [location, panel, nPanels, tilt, azimuth, pr]);

  const inputStyle = {
    width:"100%", background:"#0f172a", border:"1px solid #1e3a5f",
    color:"#e2e8f0", borderRadius:8, padding:"10px 14px",
    fontSize:14, fontFamily:"inherit", outline:"none",
    boxSizing:"border-box", transition:"border-color 0.2s",
  };
  const labelStyle = { fontSize:12, color:"#64748b", letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:6, display:"block", fontFamily:"'Space Mono',monospace" };
  const cardStyle = { background:"#0f172a", border:"1px solid #1e3a5f", borderRadius:12, padding:20 };

  return (
    <div style={{
      minHeight:"100vh", background:"#020c1b",
      fontFamily:"'DM Sans', 'Segoe UI', sans-serif",
      color:"#e2e8f0",
      backgroundImage:"radial-gradient(ellipse at 20% 50%, rgba(14,165,233,0.06) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(56,189,248,0.04) 0%, transparent 50%)",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=Space+Mono:wght@400;700&display=swap');
        * { box-sizing: border-box; }
        input:focus, select:focus { border-color: #0ea5e9 !important; }
        input[type=range] { accent-color: #0ea5e9; }
        ::placeholder { color: #334155; }
        .btn-run {
          width: 100%; padding: 14px; background: linear-gradient(135deg, #0ea5e9, #0284c7);
          border: none; border-radius: 10px; color: white; font-size: 15px; font-weight: 600;
          cursor: pointer; letter-spacing: 0.04em; transition: all 0.2s;
          font-family: 'DM Sans', sans-serif;
        }
        .btn-run:hover { transform: translateY(-1px); box-shadow: 0 8px 30px rgba(14,165,233,0.3); }
        .btn-run:active { transform: none; }
        .btn-run:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
        .stat-card { background: linear-gradient(135deg, #0f172a, #0a1628); border: 1px solid #1e3a5f; border-radius: 12px; padding: 20px; text-align: center; }
      `}</style>

      <div style={{ maxWidth:900, margin:"0 auto", padding:"40px 20px" }}>
        {/* Header */}
        <div style={{ marginBottom:40 }}>
          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:8 }}>
            <div style={{ width:36, height:36, background:"linear-gradient(135deg,#0ea5e9,#0284c7)", borderRadius:10, display:"flex", alignItems:"center", justifyContent:"center", fontSize:18 }}>☀️</div>
            <h1 style={{ margin:0, fontSize:26, fontWeight:600, letterSpacing:"-0.02em" }}>Modelador Fotovoltaico</h1>
          </div>
          <p style={{ margin:0, color:"#64748b", fontSize:14 }}>Estimación de energía anual generada por una planta FV</p>
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"340px 1fr", gap:24, alignItems:"start" }}>
          {/* ── Left panel: inputs ── */}
          <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
            <div style={cardStyle}>
              <h3 style={{ margin:"0 0 16px", fontSize:13, color:"#94a3b8", fontFamily:"'Space Mono',monospace", letterSpacing:"0.1em" }}>UBICACIÓN</h3>
              <label style={labelStyle}>Ciudad o coordenadas</label>
              <input
                style={inputStyle}
                value={location}
                onChange={e => setLocation(e.target.value)}
                onKeyDown={e => e.key === "Enter" && run()}
                placeholder="ej. Bogotá, Colombia"
              />
            </div>

            <div style={cardStyle}>
              <h3 style={{ margin:"0 0 16px", fontSize:13, color:"#94a3b8", fontFamily:"'Space Mono',monospace", letterSpacing:"0.1em" }}>PANELES</h3>

              <label style={labelStyle}>Modelo de panel</label>
              <select style={{...inputStyle, marginBottom:14}} value={panelId} onChange={e => setPanelId(e.target.value)}>
                {PANEL_DB.map(p => (
                  <option key={p.id} value={p.id}>{p.brand} — {p.model}</option>
                ))}
              </select>

              {panel && (
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8, marginBottom:14 }}>
                  {[
                    ["Pmax", `${panel.pmax} W`],
                    ["Efic.", `${panel.eta}%`],
                    ["Área", `${panel.area} m²`],
                  ].map(([k,v]) => (
                    <div key={k} style={{ background:"#020c1b", borderRadius:8, padding:"8px 10px", textAlign:"center" }}>
                      <div style={{ fontSize:10, color:"#475569", fontFamily:"'Space Mono',monospace" }}>{k}</div>
                      <div style={{ fontSize:13, fontWeight:600, color:"#0ea5e9", marginTop:2 }}>{v}</div>
                    </div>
                  ))}
                </div>
              )}

              <label style={labelStyle}>Número de paneles</label>
              <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:14 }}>
                <input style={{...inputStyle, width:80}} type="number" min={1} max={10000} value={nPanels} onChange={e => setNPanels(parseInt(e.target.value)||1)} />
                <span style={{ color:"#475569", fontSize:13 }}>= {((panel.pmax * nPanels)/1000).toFixed(1)} kWp</span>
              </div>

              <label style={labelStyle}>Inclinación: <span style={{ color:"#0ea5e9" }}>{tilt}°</span></label>
              <input style={{ width:"100%", marginBottom:14 }} type="range" min={0} max={60} value={tilt} onChange={e => setTilt(parseInt(e.target.value))} />

              <label style={labelStyle}>Azimut: <span style={{ color:"#0ea5e9" }}>{azimuth}° {azimuth === 180 ? "(Sur)" : azimuth === 0 ? "(Norte)" : azimuth === 90 ? "(Este)" : azimuth === 270 ? "(Oeste)" : ""}</span></label>
              <input style={{ width:"100%", marginBottom:14 }} type="range" min={0} max={359} value={azimuth} onChange={e => setAzimuth(parseInt(e.target.value))} />

              <label style={labelStyle}>Performance Ratio: <span style={{ color:"#0ea5e9" }}>{(pr*100).toFixed(0)}%</span></label>
              <input style={{ width:"100%" }} type="range" min={0.6} max={0.95} step={0.01} value={pr} onChange={e => setPr(parseFloat(e.target.value))} />
            </div>

            <button className="btn-run" onClick={run} disabled={loading || !location.trim()}>
              {loading ? "Calculando…" : "Calcular generación ▶"}
            </button>

            {error && (
              <div style={{ background:"#2d0a0a", border:"1px solid #7f1d1d", borderRadius:10, padding:14, color:"#fca5a5", fontSize:13 }}>
                ⚠ {error}
              </div>
            )}
          </div>

          {/* ── Right panel: results ── */}
          <div>
            {!result && !loading && (
              <div style={{ ...cardStyle, textAlign:"center", padding:"60px 20px", color:"#1e3a5f" }}>
                <div style={{ fontSize:48, marginBottom:16 }}>⚡</div>
                <p style={{ margin:0, fontSize:14 }}>Introduce una ubicación y los parámetros del sistema para ver los resultados</p>
              </div>
            )}

            {loading && (
              <div style={{ ...cardStyle, textAlign:"center", padding:"60px 20px" }}>
                <div style={{ fontSize:32, marginBottom:12 }}>🌍</div>
                <p style={{ color:"#475569", fontSize:14, margin:0 }}>Descargando datos climáticos PVGIS y simulando con pvlib…</p>
              </div>
            )}

            {result && (
              <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
                {/* Location */}
                <div style={{ background:"linear-gradient(135deg,#0c2340,#0a1628)", border:"1px solid #1e3a5f", borderRadius:12, padding:"14px 20px" }}>
                  <span style={{ fontSize:11, color:"#475569", fontFamily:"'Space Mono',monospace" }}>UBICACIÓN DETECTADA  </span>
                  <span style={{ fontSize:14, color:"#94a3b8" }}>{result.geo.name}</span>
                  <span style={{ fontSize:11, color:"#334155", marginLeft:10 }}>{result.geo.lat.toFixed(3)}°, {result.geo.lon.toFixed(3)}°</span>
                </div>

                {/* Key stats */}
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:12 }}>
                  <div className="stat-card">
                    <div style={{ fontSize:28, fontWeight:700, color:"#0ea5e9", fontFamily:"'Space Mono',monospace" }}>
                      {result.annual_kwh >= 1000 ? `${(result.annual_kwh/1000).toFixed(1)}` : Math.round(result.annual_kwh)}
                    </div>
                    <div style={{ fontSize:12, color:"#475569", marginTop:4 }}>
                      {result.annual_kwh >= 1000 ? "MWh/año" : "kWh/año"}
                    </div>
                    <div style={{ fontSize:11, color:"#1e3a5f", marginTop:6, fontFamily:"'Space Mono',monospace" }}>ENERGÍA ANUAL</div>
                  </div>
                  <div className="stat-card">
                    <div style={{ fontSize:28, fontWeight:700, color:"#38bdf8", fontFamily:"'Space Mono',monospace" }}>
                      {result.peakKw.toFixed(1)}
                    </div>
                    <div style={{ fontSize:12, color:"#475569", marginTop:4 }}>kWp instalados</div>
                    <div style={{ fontSize:11, color:"#1e3a5f", marginTop:6, fontFamily:"'Space Mono',monospace" }}>POTENCIA PICO</div>
                  </div>
                  <div className="stat-card">
                    <div style={{ fontSize:28, fontWeight:700, color:"#7dd3fc", fontFamily:"'Space Mono',monospace" }}>
                      {(result.annual_kwh / result.peakKw).toFixed(0)}
                    </div>
                    <div style={{ fontSize:12, color:"#475569", marginTop:4 }}>h equivalentes</div>
                    <div style={{ fontSize:11, color:"#1e3a5f", marginTop:6, fontFamily:"'Space Mono',monospace" }}>HORAS PLENAS</div>
                  </div>
                </div>

                {/* Monthly energy chart */}
                <div style={cardStyle}>
                  <h3 style={{ margin:"0 0 16px", fontSize:13, color:"#64748b", fontFamily:"'Space Mono',monospace", letterSpacing:"0.08em" }}>GENERACIÓN MENSUAL (kWh)</h3>
                  <BarChart data={result.monthly_kwh} color="linear-gradient(to top, #0284c7, #38bdf8)" />
                </div>

                {/* GHI chart */}
                <div style={cardStyle}>
                  <h3 style={{ margin:"0 0 16px", fontSize:13, color:"#64748b", fontFamily:"'Space Mono',monospace", letterSpacing:"0.08em" }}>IRRADIANCIA MENSUAL (kWh/m²)</h3>
                  <BarChart data={result.monthly_ghi} color="linear-gradient(to top, #b45309, #fbbf24)" />
                </div>

                {/* Monthly table */}
                <div style={cardStyle}>
                  <h3 style={{ margin:"0 0 14px", fontSize:13, color:"#64748b", fontFamily:"'Space Mono',monospace", letterSpacing:"0.08em" }}>RESUMEN MENSUAL</h3>
                  <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
                    <thead>
                      <tr>
                        {["Mes","GHI (kWh/m²)","T.amb (°C)","Energía (kWh)"].map(h => (
                          <th key={h} style={{ padding:"6px 10px", textAlign:"right", color:"#475569", fontFamily:"'Space Mono',monospace", fontSize:10, fontWeight:400, borderBottom:"1px solid #1e3a5f" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {MONTHS.map((m,i) => (
                        <tr key={i} style={{ borderBottom:"1px solid #0f172a" }}>
                          <td style={{ padding:"7px 10px", color:"#94a3b8", fontFamily:"'Space Mono',monospace" }}>{m}</td>
                          <td style={{ padding:"7px 10px", textAlign:"right", color:"#fbbf24" }}>{result.monthly_ghi[i].toFixed(1)}</td>
                          <td style={{ padding:"7px 10px", textAlign:"right", color:"#7dd3fc" }}>{result.monthly_tamb[i].toFixed(1)}</td>
                          <td style={{ padding:"7px 10px", textAlign:"right", color:"#0ea5e9", fontWeight:600 }}>{Math.round(result.monthly_kwh[i]).toLocaleString()}</td>
                        </tr>
                      ))}
                      <tr style={{ borderTop:"1px solid #1e3a5f" }}>
                        <td colSpan={3} style={{ padding:"8px 10px", color:"#64748b", fontFamily:"'Space Mono',monospace", fontSize:11 }}>TOTAL ANUAL</td>
                        <td style={{ padding:"8px 10px", textAlign:"right", color:"#38bdf8", fontWeight:700, fontFamily:"'Space Mono',monospace" }}>{Math.round(result.annual_kwh).toLocaleString()} kWh</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div style={{ fontSize:11, color:"#1e3a5f", textAlign:"center", fontFamily:"'Space Mono',monospace" }}>
                  Datos climáticos: PVGIS TMY · Motor de simulación: pvlib (Perez transposition + NOCT-SAM) · PR aplicado: {(pr*100).toFixed(0)}%
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
