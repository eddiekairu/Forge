import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for Leaflet Icons
import L from 'leaflet';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({ 
    iconUrl: markerIcon, 
    shadowUrl: markerShadow, 
    iconSize: [25, 41], 
    iconAnchor: [12, 41] 
});

L.Marker.prototype.options.icon = DefaultIcon;

function App() {
  const [data, setData] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [view, setView] = useState("map");
  const [selectedObject, setSelectedObject] = useState(null);
  const [linkedEvents, setLinkedEvents] = useState([]);
  const [logs, setLogs] = useState([{ time: new Date().toLocaleTimeString(), msg: "FORGE_TITAN_v4: System Operational." }]);

  const addLog = (msg) => setLogs(p => [{ time: new Date().toLocaleTimeString(), msg }, ...p].slice(0, 20));

  const sync = async () => {
    try {
      const [resD, resA, resT] = await Promise.all([
        axios.get('http://localhost:5001/api/preview-data'),
        axios.get('http://localhost:5001/api/alerts'),
        axios.get('http://localhost:5001/api/transactions')
      ]);
      setData(resD.data.data); setAlerts(resA.data.alerts); setTransactions(resT.data.data);
      addLog("ONTOLOGY_SYNC: Success. Nodes verified.");
    } catch (e) { addLog("ERR: Connection to Neural Node lost."); }
  };

  useEffect(() => { sync(); }, []);

  const explore = (obj) => {
    setSelectedObject(obj);
    axios.get(`http://localhost:5001/api/ontology/explore?target=${obj.name}`)
      .then(res => setLinkedEvents(res.data.linked_events));
  };

  return (
    <div style={{ display: 'flex', backgroundColor: '#020617', color: '#f1f5f9', minHeight: '100vh', width: '100vw', overflow: 'hidden', fontFamily: '"JetBrains Mono", monospace' }}>
      
      {/* 1. ARCHITECT SIDEBAR */}
      <div style={{ width: '280px', background: '#0a0f1e', borderRight: '2px solid #1e293b', padding: '40px 20px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ marginBottom: '50px', padding: '0 10px' }}>
          <h1 style={{ color: '#fff', fontSize: '22px', letterSpacing: '8px', fontWeight: '900', margin: 0 }}>FORGE</h1>
          <div style={{ color: '#38bdf8', fontSize: '10px', marginTop: '5px', letterSpacing: '2px' }}>DATA OPERATING SYSTEM</div>
        </div>
        
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {['map', 'table', 'financials', 'alerts', 'ledger'].map(v => (
            <button key={v} onClick={() => setView(v)} style={navBtnStyle(view === v)}>
              <span style={{ opacity: 0.4, marginRight: '10px' }}>0{['map', 'table', 'financials', 'alerts', 'ledger'].indexOf(v) + 1}</span>
              {v.toUpperCase()}
            </button>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', padding: '20px', background: 'rgba(56, 189, 248, 0.05)', border: '1px solid rgba(56, 189, 248, 0.2)', borderRadius: '4px' }}>
          <div style={{ fontSize: '10px', color: '#38bdf8', marginBottom: '10px' }}>● KERNEL_STABLE</div>
          <div style={{ fontSize: '9px', opacity: 0.5, lineHeight: '1.6' }}>
            ID: FORGE-NX-2026<br/>
            LOC: NAIROBI_SECTOR_07<br/>
            UPLINK: ACTIVE
          </div>
        </div>
      </div>

      {/* 2. COMMAND WORKSPACE */}
      <div style={{ flexGrow: 1, padding: '40px', overflowY: 'auto', background: 'radial-gradient(circle at top right, #0f172a, #020617)' }}>
        
        {/* TOP SEARCH (STEP 4 ONTOLOGY) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
          <div style={{ fontSize: '12px', opacity: 0.5 }}>OS_CORE / {view.toUpperCase()}</div>
          <div style={{ display: 'flex', gap: '15px' }}>
            <input placeholder="SEARCH OBJECTS..." style={inputStyle} />
            <button onClick={sync} style={actionBtnStyle}>RESYNC</button>
          </div>
        </div>

        {/* UPDATED INDUSTRIAL MAP SECTION */}
        {view === 'map' && (
          <div style={{ height: '75vh', borderRadius: '8px', overflow: 'hidden', border: '1px solid #1e293b', background: '#000' }}>
            <MapContainer center={[-1.286, 36.817]} zoom={7} style={{ height: '100%', width: '100%' }}>
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {data.map((item, i) => (
                <Marker key={i} position={[item.lat, item.lon]}>
                  <Popup><div style={{color: '#000'}}><strong>{item.name}</strong><br/>{item.status}</div></Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        )}

        {/* VIEW: FINANCIALS (NEURAL ENGINE VISUALS) */}
        {view === 'financials' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
            <div style={{ display: 'flex', gap: '15px', alignItems: 'flex-end', height: '280px', background: '#0a0f1e', padding: '40px', border: '1px solid #1e293b', borderRadius: '4px' }}>
              {transactions.map((tx, i) => (
                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%' }}>
                  <div style={{ 
                    background: tx.ml_verdict === 'FRAUD' ? 'linear-gradient(0deg, #7f1d1d, #ef4444)' : 'linear-gradient(0deg, #064e3b, #10b981)', 
                    height: `${tx.ml_risk_score}%`, 
                    boxShadow: `0 0 30px ${tx.ml_verdict === 'FRAUD' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
                    borderRadius: '2px 2px 0 0'
                  }}></div>
                  <div style={{ fontSize: '9px', marginTop: '15px', textAlign: 'center', opacity: 0.4 }}>{tx.sender.slice(0,8)}</div>
                </div>
              ))}
            </div>
            <div style={{ background: '#0a0f1e', border: '1px solid #1e293b' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead style={{ background: '#1e293b', textAlign: 'left' }}>
                  <tr><th style={{ padding: '15px' }}>ENTITY</th><th>AMOUNT</th><th>VERDICT</th><th>CONFIDENCE</th></tr>
                </thead>
                <tbody>
                  {transactions.map((tx, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid #0f172a' }}>
                      <td style={{ padding: '15px' }}>{tx.sender}</td>
                      <td>{tx.amount.toLocaleString()} KES</td>
                      <td style={{ color: tx.ml_verdict === 'FRAUD' ? '#ef4444' : '#10b981' }}>{tx.ml_verdict}</td>
                      <td style={{ opacity: 0.5 }}>{tx.ml_risk_score}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VIEW: LEDGER (AUDIT TRAIL) */}
        {view === 'ledger' && (
          <div style={{ backgroundColor: '#020617', padding: '40px', border: '1px solid #1e293b', color: '#38bdf8', height: '70vh', overflowY: 'auto', fontSize: '13px' }}>
            {logs.map((log, i) => (
              <div key={i} style={{ marginBottom: '10px', borderLeft: '2px solid #1e293b', paddingLeft: '15px' }}>
                <span style={{ opacity: 0.4, marginRight: '10px' }}>[{log.time}]</span> {log.msg}
              </div>
            ))}
          </div>
        )}

        {/* VIEW: OBJECTS (STEP 4/5) */}
        {view === 'table' && (
          <div style={{ background: '#0a0f1e', border: '1px solid #1e293b' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead style={{ background: '#1e293b', textAlign: 'left' }}>
                <tr><th style={{ padding: '20px' }}>OBJECT_ID</th><th>REGION</th><th>STATUS</th><th>ACTION</th></tr>
              </thead>
              <tbody>
                {data.map((item, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #0f172a' }}>
                    <td style={{ padding: '20px', fontWeight: 'bold' }}>{item.name}</td>
                    <td>{item.location}</td>
                    <td style={{ color: item.status === 'High-Risk' ? '#ef4444' : '#10b981' }}>{item.status}</td>
                    <td><button onClick={() => explore(item)} style={{ background: '#38bdf8', color: '#000', border: 'none', padding: '5px 12px', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}>INVESTIGATE</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 3. INVESTIGATION SLIDE-OUT (ONTOLOGY LAYER) */}
      {selectedObject && (
        <div style={{ width: '450px', background: '#0a0f1e', borderLeft: '2px solid #38bdf8', padding: '50px', position: 'fixed', right: 0, top: 0, height: '100vh', boxShadow: '-50px 0 100px rgba(0,0,0,0.8)', zIndex: 1000 }}>
          <button onClick={() => setSelectedObject(null)} style={{ color: '#38bdf8', background: 'none', border: '1px solid #38bdf8', padding: '5px 10px', cursor: 'pointer', fontSize: '10px' }}>TERMINATE_VIEW ✕</button>
          <div style={{ marginTop: '50px' }}>
            <div style={{ fontSize: '10px', color: '#38bdf8', marginBottom: '10px' }}>OBJECT_FOCUS</div>
            <h2 style={{ margin: 0, fontSize: '32px', fontWeight: '900' }}>{selectedObject.name}</h2>
            <div style={{ display: 'flex', gap: '20px', marginTop: '30px', fontSize: '12px' }}>
              <div><div style={{ opacity: 0.4 }}>LOC</div>{selectedObject.location}</div>
              <div><div style={{ opacity: 0.4 }}>LAT</div>{selectedObject.lat}</div>
              <div><div style={{ opacity: 0.4 }}>LON</div>{selectedObject.lon}</div>
            </div>
            
            <div style={{ marginTop: '50px', borderTop: '1px solid #1e293b', paddingTop: '30px' }}>
              <div style={{ fontSize: '10px', color: '#38bdf8', marginBottom: '20px' }}>LINKED_FINANCIAL_EVENTS</div>
              {linkedEvents.map((ev, i) => (
                <div key={i} style={{ padding: '20px', background: '#020617', border: '1px solid #1e293b', marginBottom: '15px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span style={{ fontWeight: 'bold' }}>{ev.amount} KES</span>
                    <span style={{ color: ev.is_fraud ? '#ef4444' : '#10b981', fontSize: '10px' }}>{ev.is_fraud ? 'CRITICAL' : 'SECURE'}</span>
                  </div>
                  <div style={{ fontSize: '10px', opacity: 0.4 }}>TIMESTAMP: {new Date().toLocaleDateString()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const navBtnStyle = (act) => ({
  padding: '16px 20px', textAlign: 'left', background: act ? 'rgba(56, 189, 248, 0.1)' : 'transparent', color: act ? '#38bdf8' : '#475569', border: 'none', borderLeft: act ? '2px solid #38bdf8' : '2px solid transparent', cursor: 'pointer', fontSize: '11px', letterSpacing: '2px', transition: '0.2s', marginBottom: '4px'
});
const inputStyle = { padding: '12px 20px', background: '#0a0f1e', border: '1px solid #1e293b', color: '#fff', fontSize: '12px', width: '350px', outline: 'none' };
const actionBtnStyle = { padding: '12px 25px', background: '#38bdf8', color: '#000', border: 'none', fontWeight: 'bold', fontSize: '11px', cursor: 'pointer', letterSpacing: '1px' };

export default App;
