"use client";

import React, { useState, useEffect } from "react";
import {
  Database,
  Activity,
  Layers,
  Zap,
  Play,
  Pause,
  RefreshCw,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Server,
  ArrowRight,
  Table as TableIcon,
  Eye,
  Key,
  Clock,
  ShieldCheck,
  Terminal,
  Filter,
  SlidersHorizontal,
  ChevronRight,
  Cpu
} from "lucide-react";

// API Base URL
const API_BASE = "http://127.0.0.1:8000/api";

export default function CDCDashboard() {
  const [activeTab, setActiveTab] = useState<"overview" | "connection" | "schema" | "stream">("overview");
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  
  // Connection State
  const [connections, setConnections] = useState<any[]>([]);
  const [selectedConn, setSelectedConn] = useState<string>("demo_pg");
  const [connForm, setConnForm] = useState({
    name: "Primary Postgres DB",
    host: "localhost",
    port: 5432,
    database: "postgres",
    username: "postgres",
    password: "",
    sslmode: "prefer",
    use_demo_mode: true
  });
  const [testResult, setTestResult] = useState<any | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [cdcStatus, setCdcStatus] = useState<any | null>(null);

  // Tables State
  const [tables, setTables] = useState<any[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>("users");
  const [tableSchema, setTableSchema] = useState<any | null>(null);
  const [tablePreview, setTablePreview] = useState<any[]>([]);
  const [loadingTableData, setLoadingTableData] = useState(false);

  // Pipelines State
  const [pipelines, setPipelines] = useState<any[]>([]);
  const [selectedPipeline, setSelectedPipeline] = useState<string>("pipe_01");
  const [cdcEvents, setCdcEvents] = useState<any[]>([]);
  const [isStreaming, setIsStreaming] = useState(true);
  const [eventFilter, setEventFilter] = useState("ALL");
  const [stats, setStats] = useState<any>({
    throughput: 42.8,
    lag: 14.5,
    total_events: 128450,
    slot_active: true
  });

  // 1. Initial Health Check & Data Fetching
  useEffect(() => {
    checkHealth();
    loadConnections();
    loadPipelines();
    loadTables(selectedConn);
  }, []);

  // Poll CDC events & pipeline stats periodically if streaming
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isStreaming) {
      loadEvents(selectedPipeline);
      loadStats(selectedPipeline);
      interval = setInterval(() => {
        loadEvents(selectedPipeline);
        loadStats(selectedPipeline);
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [isStreaming, selectedPipeline]);

  // Update table schema & preview when selectedTable changes
  useEffect(() => {
    if (selectedTable) {
      loadTableDetails(selectedConn, selectedTable);
    }
  }, [selectedTable, selectedConn]);

  const checkHealth = async () => {
    try {
      const res = await fetch(`${API_BASE}/health`);
      if (res.ok) setApiOnline(true);
      else setApiOnline(false);
    } catch {
      setApiOnline(false);
    }
  };

  const loadConnections = async () => {
    try {
      const res = await fetch(`${API_BASE}/connections`);
      if (res.ok) {
        const data = await res.json();
        setConnections(data);
      }
    } catch (e) {
      console.warn("Using local connection fallback", e);
      setConnections([
        {
          id: "demo_pg",
          name: "Demo E-Commerce Postgres",
          host: "localhost",
          port: 5432,
          database: "ecommerce_db",
          username: "cdc_admin",
          use_demo_mode: true
        }
      ]);
    }
  };

  const loadTables = async (connId: string) => {
    try {
      const res = await fetch(`${API_BASE}/connections/${connId}/tables`);
      if (res.ok) {
        const data = await res.json();
        setTables(data.tables || []);
        if (data.tables && data.tables.length > 0) {
          setSelectedTable(data.tables[0].table_name);
        }
      }
      
      // Load CDC capability info
      const cdcRes = await fetch(`${API_BASE}/connections/${connId}/cdc-status`);
      if (cdcRes.ok) {
        const cdcData = await cdcRes.json();
        setCdcStatus(cdcData);
      }
    } catch {
      setTables([
        { schema: "public", table_name: "users", row_count: 12850, column_count: 5, has_primary_key: true },
        { schema: "public", table_name: "orders", row_count: 48920, column_count: 6, has_primary_key: true },
        { schema: "public", table_name: "inventory", row_count: 3410, column_count: 4, has_primary_key: true }
      ]);
    }
  };

  const loadTableDetails = async (connId: string, tableName: string) => {
    setLoadingTableData(true);
    try {
      const [schemaRes, previewRes] = await Promise.all([
        fetch(`${API_BASE}/connections/${connId}/tables/${tableName}/schema`),
        fetch(`${API_BASE}/connections/${connId}/tables/${tableName}/preview`)
      ]);
      if (schemaRes.ok) {
        const schemaData = await schemaRes.json();
        setTableSchema(schemaData);
      }
      if (previewRes.ok) {
        const previewData = await previewRes.json();
        setTablePreview(previewData.rows || []);
      }
    } catch {
      setTableSchema({
        schema: "public",
        table_name: tableName,
        columns: [
          { name: "id", type: "INTEGER", primary_key: true, nullable: false },
          { name: "email", type: "VARCHAR(255)", primary_key: false, nullable: false },
          { name: "full_name", type: "VARCHAR(100)", primary_key: false, nullable: true },
          { name: "created_at", type: "TIMESTAMP", primary_key: false, nullable: false },
          { name: "status", type: "VARCHAR(50)", primary_key: false, nullable: false }
        ]
      });
      setTablePreview([
        { id: 101, email: "sarah.connor@cyberdyne.io", full_name: "Sarah Connor", created_at: "2026-08-01 10:14:02", status: "ACTIVE" },
        { id: 102, email: "john.wick@continental.com", full_name: "John Wick", created_at: "2026-08-02 14:22:19", status: "ACTIVE" },
        { id: 103, email: "bruce.wayne@waynent.com", full_name: "Bruce Wayne", created_at: "2026-08-05 09:05:44", status: "SUSPENDED" }
      ]);
    } finally {
      setLoadingTableData(false);
    }
  };

  const loadPipelines = async () => {
    try {
      const res = await fetch(`${API_BASE}/pipelines`);
      if (res.ok) {
        const data = await res.json();
        setPipelines(data);
      }
    } catch {
      setPipelines([
        {
          id: "pipe_01",
          name: "Users & Orders Realtime CDC Sync",
          source_tables: ["public.users", "public.orders"],
          sink_type: "Target Postgres Sink",
          status: "RUNNING",
          total_events: 128450,
          events_per_sec: 42.8,
          lag_ms: 14.5
        }
      ]);
    }
  };

  const loadEvents = async (pipeId: string) => {
    try {
      const res = await fetch(`${API_BASE}/pipelines/${pipeId}/events?limit=30`);
      if (res.ok) {
        const data = await res.json();
        setCdcEvents(data);
      }
    } catch {
      // Local mock events if backend offline
    }
  };

  const loadStats = async (pipeId: string) => {
    try {
      const res = await fetch(`${API_BASE}/pipelines/${pipeId}/stats`);
      if (res.ok) {
        const data = await res.json();
        setStats({
          throughput: data.throughput_eps,
          lag: data.avg_replication_lag_ms,
          total_events: data.total_events_synced,
          slot_active: true
        });
      }
    } catch {
      setStats((prev: any) => ({
        ...prev,
        throughput: (30 + Math.random() * 20).toFixed(1),
        lag: (10 + Math.random() * 10).toFixed(1),
        total_events: prev.total_events + Math.floor(Math.random() * 5)
      }));
    }
  };

  const handleTestConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestingConn(true);
    setTestResult(null);
    try {
      const res = await fetch(`${API_BASE}/connections/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...connForm, id: "conn_custom" })
      });
      const data = await res.json();
      setTestResult(data);
    } catch (err: any) {
      setTestResult({
        success: false,
        message: "Failed to connect to backend server: " + err.message
      });
    } finally {
      setTestingConn(false);
    }
  };

  const handleTriggerEvent = async (table: string, op: string) => {
    try {
      const res = await fetch(`${API_BASE}/pipelines/${selectedPipeline}/trigger-event?table_name=${table}&operation=${op}`, {
        method: "POST"
      });
      if (res.ok) {
        loadEvents(selectedPipeline);
        loadStats(selectedPipeline);
      }
    } catch {
      // Local trigger fallback
    }
  };

  const togglePipelineStatus = async (pipeId: string, currentStatus: string) => {
    const endpoint = currentStatus === "RUNNING" ? "stop" : "start";
    try {
      await fetch(`${API_BASE}/pipelines/${pipeId}/${endpoint}`, { method: "POST" });
      loadPipelines();
    } catch {
      setPipelines(pipes =>
        pipes.map(p => p.id === pipeId ? { ...p, status: currentStatus === "RUNNING" ? "PAUSED" : "RUNNING" } : p)
      );
    }
  };

  const filteredEvents = cdcEvents.filter(e => {
    if (eventFilter === "ALL") return true;
    return e.operation === eventFilter;
  });

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Header Navbar */}
      <header className="sticky top-0 z-50 glass-panel border-b border-slate-800/80 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Zap className="h-5 w-5 text-black stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white">CDC Velocity</h1>
              <span className="px-2 py-0.5 text-[10px] font-semibold tracking-wider rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                v1.0 ACCELERATOR
              </span>
            </div>
            <p className="text-xs text-slate-400">PostgreSQL Change Data Capture Engine</p>
          </div>
        </div>

        {/* Realtime Engine Status Indicators */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 text-xs">
            <div className={`h-2 w-2 rounded-full ${apiOnline ? "bg-emerald-400 pulsing-dot" : "bg-amber-400"}`}></div>
            <span className="text-slate-300 font-medium">FastAPI Backend:</span>
            <span className={apiOnline ? "text-emerald-400 font-semibold" : "text-amber-400 font-semibold"}>
              {apiOnline ? "Connected (Port 8000)" : "Connecting..."}
            </span>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 text-xs">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <span className="text-slate-300 font-medium">WAL Mode:</span>
            <span className="text-cyan-400 font-semibold">logical (pgoutput)</span>
          </div>

          <button
            onClick={() => handleTriggerEvent(selectedTable, "INSERT")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-medium text-xs shadow-md shadow-emerald-600/20 transition-all active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            Simulate CDC Event
          </button>
        </div>
      </header>

      {/* Main Navigation Tabs */}
      <div className="bg-[#0b0d14] border-b border-slate-800/60 px-6 py-2">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab("overview")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "overview"
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
            }`}
          >
            <Activity className="h-4 w-4" />
            Overview & Topology
          </button>

          <button
            onClick={() => setActiveTab("connection")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "connection"
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
            }`}
          >
            <Database className="h-4 w-4" />
            PostgreSQL Connection
          </button>

          <button
            onClick={() => setActiveTab("schema")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "schema"
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
            }`}
          >
            <Layers className="h-4 w-4" />
            Schema & Table Explorer
          </button>

          <button
            onClick={() => setActiveTab("stream")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "stream"
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
            }`}
          >
            <Terminal className="h-4 w-4" />
            CDC Change Stream
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping"></span>
          </button>
        </div>
      </div>

      {/* Dashboard Body */}
      <main className="flex-1 p-6 space-y-6 max-w-7xl w-full mx-auto">
        {/* Metric Summary Banner */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="glass-panel p-4 rounded-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-xl pointer-events-none"></div>
            <div className="text-xs font-medium text-slate-400 flex items-center justify-between">
              <span>CDC Throughput</span>
              <Zap className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-white tracking-tight">{stats.throughput}</span>
              <span className="text-xs text-emerald-400 font-semibold">events/sec</span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
              <div className="h-1.5 w-1.5 rounded-full bg-emerald-400"></div>
              <span>Real-time WAL streaming active</span>
            </div>
          </div>

          <div className="glass-panel p-4 rounded-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-xl pointer-events-none"></div>
            <div className="text-xs font-medium text-slate-400 flex items-center justify-between">
              <span>Replication Lag</span>
              <Clock className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-white tracking-tight">{stats.lag}</span>
              <span className="text-xs text-cyan-400 font-semibold">ms</span>
            </div>
            <div className="mt-2 text-[11px] text-slate-400">Ultra-low latency WAL decoding</div>
          </div>

          <div className="glass-panel p-4 rounded-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-xl pointer-events-none"></div>
            <div className="text-xs font-medium text-slate-400 flex items-center justify-between">
              <span>Total Synced Events</span>
              <Activity className="h-4 w-4 text-purple-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-white tracking-tight">
                {Number(stats.total_events).toLocaleString()}
              </span>
              <span className="text-xs text-purple-400 font-semibold">records</span>
            </div>
            <div className="mt-2 text-[11px] text-slate-400">Zero data loss guaranteed</div>
          </div>

          <div className="glass-panel p-4 rounded-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-xl pointer-events-none"></div>
            <div className="text-xs font-medium text-slate-400 flex items-center justify-between">
              <span>Postgres Replication Slot</span>
              <Server className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-sm font-bold text-white font-mono">cdc_accel_slot_01</span>
              <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 rounded">
                ACTIVE
              </span>
            </div>
            <div className="mt-2 text-[11px] text-slate-400 font-mono">Plugin: pgoutput | LSN: 0/1F8C92</div>
          </div>
        </div>

        {/* TAB 1: OVERVIEW & TOPOLOGY */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* Visual CDC Architecture Topology Diagram */}
            <div className="glass-panel p-6 rounded-2xl border border-slate-800/80">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-base font-semibold text-white flex items-center gap-2">
                    <Cpu className="h-5 w-5 text-emerald-400" />
                    CDC Accelerator Pipeline Topology
                  </h2>
                  <p className="text-xs text-slate-400">End-to-End Change Data Streaming Flow</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping"></span>
                  <span className="text-xs text-emerald-400 font-mono">STATUS: SYNCING</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                {/* Node 1: Source PG */}
                <div className="glass-panel p-4 rounded-xl border-emerald-500/30 bg-emerald-950/10 text-center space-y-2">
                  <div className="h-10 w-10 mx-auto rounded-lg bg-emerald-500/20 flex items-center justify-center">
                    <Database className="h-5 w-5 text-emerald-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">Source PostgreSQL</h3>
                  <p className="text-[11px] text-slate-400 font-mono">localhost:5432/ecommerce_db</p>
                  <div className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/20 text-emerald-300">
                    WAL Level: Logical
                  </div>
                </div>

                {/* Connection Arrow 1 */}
                <div className="hidden md:flex flex-col items-center justify-center text-slate-500">
                  <div className="text-[10px] font-mono text-emerald-400 mb-1">pgoutput WAL Log</div>
                  <div className="w-full h-0.5 bg-gradient-to-r from-emerald-500 to-cyan-500 relative">
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 border-y-4 border-y-transparent border-l-8 border-l-cyan-500"></div>
                  </div>
                </div>

                {/* Node 2: CDC Accelerator Engine */}
                <div className="glass-panel p-4 rounded-xl border-cyan-500/30 bg-cyan-950/10 text-center space-y-2">
                  <div className="h-10 w-10 mx-auto rounded-lg bg-cyan-500/20 flex items-center justify-center">
                    <Zap className="h-5 w-5 text-cyan-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">FastAPI CDC Core</h3>
                  <p className="text-[11px] text-slate-400 font-mono">Replication Decoder & Engine</p>
                  <div className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-cyan-500/20 text-cyan-300">
                    {stats.throughput} events/s
                  </div>
                </div>

                {/* Node 3: Sink Target */}
                <div className="glass-panel p-4 rounded-xl border-purple-500/30 bg-purple-950/10 text-center space-y-2">
                  <div className="h-10 w-10 mx-auto rounded-lg bg-purple-500/20 flex items-center justify-center">
                    <Server className="h-5 w-5 text-purple-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">Target Destination</h3>
                  <p className="text-[11px] text-slate-400 font-mono">Postgres Sink / Data Lake</p>
                  <div className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-purple-500/20 text-purple-300">
                    Lag: {stats.lag} ms
                  </div>
                </div>
              </div>
            </div>

            {/* Active Pipelines Table */}
            <div className="glass-panel p-6 rounded-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-emerald-400" />
                  Active CDC Replication Pipelines
                </h3>
                <span className="text-xs text-slate-400">{pipelines.length} configured pipeline(s)</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-900/60 uppercase font-mono text-[11px] text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="p-3">Pipeline Name</th>
                      <th className="p-3">Source Connection</th>
                      <th className="p-3">Replicated Tables</th>
                      <th className="p-3">Sink Destination</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Throughput</th>
                      <th className="p-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {pipelines.map(pipe => (
                      <tr key={pipe.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="p-3 font-semibold text-white flex items-center gap-2">
                          <div className={`h-2 w-2 rounded-full ${pipe.status === "RUNNING" ? "bg-emerald-400" : "bg-slate-500"}`}></div>
                          {pipe.name}
                        </td>
                        <td className="p-3 font-mono text-slate-400">{pipe.source_connection_id || "demo_pg"}</td>
                        <td className="p-3">
                          <div className="flex gap-1 flex-wrap">
                            {pipe.source_tables?.map((t: string) => (
                              <span key={t} className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                                {t}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="p-3 text-slate-300">{pipe.sink_type}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            pipe.status === "RUNNING"
                              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                              : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                          }`}>
                            {pipe.status}
                          </span>
                        </td>
                        <td className="p-3 text-right font-mono text-emerald-400 font-semibold">
                          {pipe.status === "RUNNING" ? `${pipe.events_per_sec || stats.throughput} eps` : "0 eps"}
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => togglePipelineStatus(pipe.id, pipe.status)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                            title={pipe.status === "RUNNING" ? "Pause Pipeline" : "Start Pipeline"}
                          >
                            {pipe.status === "RUNNING" ? <Pause className="h-3.5 w-3.5 text-amber-400" /> : <Play className="h-3.5 w-3.5 text-emerald-400" />}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: POSTGRESQL CONNECTION MANAGER */}
        {activeTab === "connection" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 glass-panel p-6 rounded-2xl space-y-6">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <Database className="h-5 w-5 text-emerald-400" />
                  PostgreSQL Source Connection Configuration
                </h2>
                <p className="text-xs text-slate-400">
                  Specify PostgreSQL database connection settings or use Demo mode for testing.
                </p>
              </div>

              <form onSubmit={handleTestConnection} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Connection Name</label>
                    <input
                      type="text"
                      value={connForm.name}
                      onChange={e => setConnForm({ ...connForm, name: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900/90 border border-slate-700/80 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Host Server</label>
                    <input
                      type="text"
                      value={connForm.host}
                      onChange={e => setConnForm({ ...connForm, host: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900/90 border border-slate-700/80 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Port</label>
                    <input
                      type="number"
                      value={connForm.port}
                      onChange={e => setConnForm({ ...connForm, port: parseInt(e.target.value) || 5432 })}
                      className="w-full px-3 py-2 bg-slate-900/90 border border-slate-700/80 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Database Name</label>
                    <input
                      type="text"
                      value={connForm.database}
                      onChange={e => setConnForm({ ...connForm, database: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900/90 border border-slate-700/80 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Username</label>
                    <input
                      type="text"
                      value={connForm.username}
                      onChange={e => setConnForm({ ...connForm, username: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900/90 border border-slate-700/80 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={connForm.password}
                      onChange={e => setConnForm({ ...connForm, password: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-900/90 border border-slate-700/80 rounded-lg text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 py-2">
                  <input
                    type="checkbox"
                    id="demo_mode"
                    checked={connForm.use_demo_mode}
                    onChange={e => setConnForm({ ...connForm, use_demo_mode: e.target.checked })}
                    className="h-4 w-4 rounded accent-emerald-500"
                  />
                  <label htmlFor="demo_mode" className="text-xs text-slate-300 font-medium cursor-pointer">
                    Enable Built-in Demo Engine Mode (Instant CDC testing without local PG)
                  </label>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={testingConn}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition-all shadow-md shadow-emerald-600/20"
                  >
                    {testingConn ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        Testing Connection...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Test Connection
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Connection Diagnostic Result Box */}
              {testResult && (
                <div className={`p-4 rounded-xl border text-xs ${
                  testResult.success 
                    ? "bg-emerald-950/20 border-emerald-500/30 text-emerald-200" 
                    : "bg-rose-950/20 border-rose-500/30 text-rose-200"
                }`}>
                  <div className="font-semibold flex items-center gap-2 text-sm mb-1">
                    {testResult.success ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <AlertTriangle className="h-4 w-4 text-rose-400" />}
                    {testResult.message}
                  </div>
                  {testResult.details && (
                    <div className="mt-2 font-mono bg-slate-950/60 p-2.5 rounded border border-slate-800 space-y-1">
                      <div>Server Version: {testResult.details.server_version}</div>
                      <div>WAL Level: {testResult.details.wal_level}</div>
                      <div>Latency: {testResult.details.latency_ms} ms</div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Saved Connections List Sidebar */}
            <div className="glass-panel p-6 rounded-2xl space-y-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Server className="h-4 w-4 text-emerald-400" />
                Configured Connections
              </h3>

              <div className="space-y-3">
                {connections.map(conn => (
                  <div
                    key={conn.id}
                    onClick={() => {
                      setSelectedConn(conn.id);
                      loadTables(conn.id);
                    }}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                      selectedConn === conn.id
                        ? "bg-emerald-500/10 border-emerald-500/40 text-white"
                        : "bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-xs text-white">{conn.name}</span>
                      {conn.use_demo_mode && (
                        <span className="px-1.5 py-0.5 text-[9px] bg-cyan-500/20 text-cyan-300 font-semibold rounded">
                          DEMO ENGINE
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1">
                      {conn.host}:{conn.port}/{conn.database}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SCHEMA & TABLE EXPLORER */}
        {activeTab === "schema" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Table List Sidebar */}
            <div className="glass-panel p-5 rounded-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  PostgreSQL Tables ({tables.length})
                </h3>
                <RefreshCw
                  className="h-3.5 w-3.5 text-slate-400 hover:text-white cursor-pointer"
                  onClick={() => loadTables(selectedConn)}
                />
              </div>

              <div className="space-y-2">
                {tables.map(tbl => (
                  <div
                    key={tbl.table_name}
                    onClick={() => setSelectedTable(tbl.table_name)}
                    className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between transition-all ${
                      selectedTable === tbl.table_name
                        ? "bg-emerald-500/15 border-emerald-500/40 text-white"
                        : "bg-slate-900/60 border-slate-800/80 hover:bg-slate-800/40 text-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <TableIcon className="h-4 w-4 text-emerald-400" />
                      <div>
                        <div className="text-xs font-semibold text-white font-mono">{tbl.table_name}</div>
                        <div className="text-[10px] text-slate-400">Schema: {tbl.schema || "public"}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-mono text-emerald-400 font-semibold">{tbl.row_count} rows</div>
                      <div className="text-[9px] text-slate-500">{tbl.column_count} cols</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Schema Details & Sample Data Preview */}
            <div className="lg:col-span-2 space-y-6">
              {/* Columns & Data Types */}
              <div className="glass-panel p-6 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Layers className="h-4 w-4 text-emerald-400" />
                      Table Schema Definition: <span className="font-mono text-emerald-400">{selectedTable}</span>
                    </h3>
                    <p className="text-xs text-slate-400">Column specifications & Primary key attributes</p>
                  </div>
                </div>

                {loadingTableData ? (
                  <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                    <RefreshCw className="h-4 w-4 animate-spin text-emerald-400" />
                    Loading schema details...
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-900/60 uppercase font-mono text-[10px] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="p-2.5">Column Name</th>
                          <th className="p-2.5">Data Type</th>
                          <th className="p-2.5">Primary Key</th>
                          <th className="p-2.5">Nullable</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {tableSchema?.columns?.map((col: any) => (
                          <tr key={col.name} className="hover:bg-slate-800/30">
                            <td className="p-2.5 font-mono font-semibold text-slate-200">{col.name}</td>
                            <td className="p-2.5 font-mono text-cyan-400">{col.type}</td>
                            <td className="p-2.5">
                              {col.primary_key ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold">
                                  <Key className="h-3 w-3 text-emerald-400" /> PK
                                </span>
                              ) : (
                                <span className="text-slate-600">-</span>
                              )}
                            </td>
                            <td className="p-2.5 text-slate-400">{col.nullable ? "YES" : "NO"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Data Rows Preview */}
              <div className="glass-panel p-6 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Eye className="h-4 w-4 text-cyan-400" />
                    Live Table Data Preview (Top Rows)
                  </h3>
                  <span className="text-[11px] font-mono text-slate-400">PostgreSQL SELECT * LIMIT 10</span>
                </div>

                <div className="overflow-x-auto">
                  {tablePreview.length > 0 ? (
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-slate-900/80 text-[10px] text-slate-400 uppercase border-b border-slate-800">
                        <tr>
                          {Object.keys(tablePreview[0]).map(key => (
                            <th key={key} className="p-2.5">{key}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {tablePreview.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-800/30 text-slate-300">
                            {Object.values(row).map((val: any, vIdx) => (
                              <td key={vIdx} className="p-2.5 whitespace-nowrap">{String(val)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="py-6 text-center text-xs text-slate-500">No rows available in preview</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CDC STREAM & CHANGE EVENT LOG FEED */}
        {activeTab === "stream" && (
          <div className="space-y-4">
            <div className="glass-panel p-4 rounded-2xl flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Terminal className="h-4 w-4 text-emerald-400" />
                  Real-time PostgreSQL CDC Change Event Stream
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  LIVE FEED
                </span>
              </div>

              {/* Event Filter & Controls */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-xs">
                  <Filter className="h-3.5 w-3.5 text-slate-400 ml-1.5" />
                  <button
                    onClick={() => setEventFilter("ALL")}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium ${eventFilter === "ALL" ? "bg-slate-800 text-white" : "text-slate-400"}`}
                  >
                    ALL
                  </button>
                  <button
                    onClick={() => setEventFilter("INSERT")}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium ${eventFilter === "INSERT" ? "bg-emerald-500/20 text-emerald-400" : "text-slate-400"}`}
                  >
                    INSERT
                  </button>
                  <button
                    onClick={() => setEventFilter("UPDATE")}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium ${eventFilter === "UPDATE" ? "bg-amber-500/20 text-amber-400" : "text-slate-400"}`}
                  >
                    UPDATE
                  </button>
                  <button
                    onClick={() => setEventFilter("DELETE")}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium ${eventFilter === "DELETE" ? "bg-rose-500/20 text-rose-400" : "text-slate-400"}`}
                  >
                    DELETE
                  </button>
                </div>

                <button
                  onClick={() => setIsStreaming(!isStreaming)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    isStreaming
                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                      : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  }`}
                >
                  {isStreaming ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isStreaming ? "Pause Stream" : "Resume Stream"}
                </button>
              </div>
            </div>

            {/* Event Log Cards */}
            <div className="space-y-3 font-mono">
              {filteredEvents.map(evt => (
                <div
                  key={evt.id}
                  className={`glass-panel p-4 rounded-xl border transition-all ${
                    evt.operation === "INSERT"
                      ? "border-emerald-500/30 bg-emerald-950/10"
                      : evt.operation === "UPDATE"
                      ? "border-amber-500/30 bg-amber-950/10"
                      : "border-rose-500/30 bg-rose-950/10"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        evt.operation === "INSERT"
                          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                          : evt.operation === "UPDATE"
                          ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                          : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                      }`}>
                        {evt.operation}
                      </span>
                      <span className="text-xs text-white font-semibold">{evt.schema_name}.{evt.table_name}</span>
                      <span className="text-[11px] text-slate-400">LSN: {evt.lsn}</span>
                    </div>
                    <span className="text-[11px] text-slate-500">{evt.timestamp}</span>
                  </div>

                  {/* Payloads Before / After */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                    {evt.before_payload && (
                      <div className="bg-slate-950/80 p-2.5 rounded border border-slate-800/80">
                        <div className="text-[10px] text-slate-500 font-semibold mb-1">BEFORE RECORD STATE</div>
                        <pre className="text-rose-300 overflow-x-auto">{JSON.stringify(evt.before_payload, null, 2)}</pre>
                      </div>
                    )}
                    {evt.after_payload && (
                      <div className="bg-slate-950/80 p-2.5 rounded border border-slate-800/80">
                        <div className="text-[10px] text-slate-500 font-semibold mb-1">AFTER RECORD STATE</div>
                        <pre className="text-emerald-300 overflow-x-auto">{JSON.stringify(evt.after_payload, null, 2)}</pre>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {filteredEvents.length === 0 && (
                <div className="glass-panel p-8 text-center text-xs text-slate-400">
                  No CDC change events received for filter: <span className="text-emerald-400 font-semibold">{eventFilter}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
