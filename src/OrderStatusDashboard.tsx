import * as React from 'react';
import { useState, useMemo } from "react";
import * as ReactDOM from "react-dom/client";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  PieChart,
  Pie,
  Legend
} from "recharts";

export interface OrderItem {
  id: string;
  customerName?: string;
  customerContact?: string;
  customerEmail?: string;
  status: string;
  deliveryMethod?: "shipping" | "pickup" | string;
  shippingFee?: number;
  shippingAddress?: string;
  recipeId?: string;
  yarnColorName?: string;
  customPrice?: number;
  date?: string;
  notes?: string;
  isReservation?: boolean;
  isCheckoutHold?: boolean;
  actualMaterials?: Array<{ materialId: string; quantity: number }>;
  source?: string;
}

export interface OrderStatusDashboardProps {
  orders?: OrderItem[];
  onNavigate?: (tab: string) => void;
  onSelectOrder?: (orderId: string) => void;
}

export function OrderStatusDashboard({ orders = [], onNavigate, onSelectOrder }: OrderStatusDashboardProps) {
  const [activeTab, setActiveTab] = useState<"bar" | "pie">("bar");
  const [selectedStage, setSelectedStage] = useState<string | null>(null);
  const [demoOrders, setDemoOrders] = useState<OrderItem[] | null>(null);

  // Effective orders: either props orders or demo orders if user opted in when empty
  const currentOrders = useMemo(() => {
    if (orders && orders.length > 0) return orders;
    if (demoOrders && demoOrders.length > 0) return demoOrders;
    return orders || [];
  }, [orders, demoOrders]);

  // Categorize order into one of the key studio stages
  const getOrderStage = (order: OrderItem): "Crocheting" | "Shipped" | "Pickup" | "Placed" | "Delayed" => {
    const status = (order.status || "").toLowerCase().trim();
    const delivery = (order.deliveryMethod || "").toLowerCase().trim();

    if (status === "crocheting" || status === "in progress" || status.includes("crochet")) {
      return "Crocheting";
    }
    if (status === "delayed" || status === "on hold") {
      return "Delayed";
    }
    if (
      status === "paid & complete" ||
      status === "completed" ||
      status === "unpaid & complete" ||
      status === "unpaid complete" ||
      status === "fulfilled"
    ) {
      if (delivery === "pickup" || delivery.includes("pick")) {
        return "Pickup";
      }
      return "Shipped";
    }
    if (status === "placed" || status === "pending" || status === "new") {
      if (delivery === "pickup" && (order.isReservation || order.isCheckoutHold)) {
        return "Pickup";
      }
      return "Placed";
    }
    // Default fallback based on delivery method
    if (delivery === "pickup") return "Pickup";
    if (delivery === "shipping") return "Shipped";
    return "Placed";
  };

  // Compute stage aggregates
  const stageStats = useMemo(() => {
    const stats: Record<string, { count: number; totalValue: number; orders: OrderItem[] }> = {
      Crocheting: { count: 0, totalValue: 0, orders: [] },
      Shipped: { count: 0, totalValue: 0, orders: [] },
      Pickup: { count: 0, totalValue: 0, orders: [] },
      Placed: { count: 0, totalValue: 0, orders: [] },
      Delayed: { count: 0, totalValue: 0, orders: [] },
    };

    currentOrders.forEach(order => {
      const stage = getOrderStage(order);
      if (stats[stage]) {
        stats[stage].count++;
        const price = typeof order.customPrice === "number" ? order.customPrice : parseFloat(String(order.customPrice || 0)) || 0;
        stats[stage].totalValue += price;
        stats[stage].orders.push(order);
      }
    });

    return stats;
  }, [currentOrders]);

  const chartData = useMemo(() => [
    {
      stage: "Crocheting",
      displayName: "Crocheting",
      count: stageStats.Crocheting.count,
      totalValue: stageStats.Crocheting.totalValue,
      color: "#D97706", // Amber 600
      accentColor: "#F59E0B",
      icon: "🧶",
      badgeClass: "bg-amber-100 text-amber-900 border-amber-200",
      desc: "Handcrafted on hook in workshop",
      actionLabel: "Active Crafting",
    },
    {
      stage: "Shipped",
      displayName: "Shipped",
      count: stageStats.Shipped.count,
      totalValue: stageStats.Shipped.totalValue,
      color: "#0284C7", // Sky 600
      accentColor: "#38BDF8",
      icon: "🚚",
      badgeClass: "bg-sky-100 text-sky-900 border-sky-200",
      desc: "Dispatched via postal or courier",
      actionLabel: "En Route / Delivered",
    },
    {
      stage: "Pickup",
      displayName: "Pickup",
      count: stageStats.Pickup.count,
      totalValue: stageStats.Pickup.totalValue,
      color: "#059669", // Emerald 600
      accentColor: "#34D399",
      icon: "🛍️",
      badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-200",
      desc: "Studio pickup ready or collected",
      actionLabel: "Local Studio Hand-off",
    },
    {
      stage: "Placed",
      displayName: "Placed",
      count: stageStats.Placed.count,
      totalValue: stageStats.Placed.totalValue,
      color: "#7C3AED", // Violet 600
      accentColor: "#A78BFA",
      icon: "✨",
      badgeClass: "bg-purple-100 text-purple-900 border-purple-200",
      desc: "Queued & yarn sourcing underway",
      actionLabel: "Under Review",
    },
    {
      stage: "Delayed",
      displayName: "Delayed",
      count: stageStats.Delayed.count,
      totalValue: stageStats.Delayed.totalValue,
      color: "#E11D48", // Rose 600
      accentColor: "#FB7185",
      icon: "⚠️",
      badgeClass: "bg-rose-100 text-rose-900 border-rose-200",
      desc: "Awaiting material replenishment",
      actionLabel: "Action Required",
    },
  ], [stageStats]);

  const totalOrdersCount = currentOrders.length;
  const inProgressCount = stageStats.Crocheting.count + stageStats.Placed.count;
  const fulfilledCount = stageStats.Shipped.count + stageStats.Pickup.count;

  // Filtered orders list based on selected stage
  const filteredOrders = useMemo(() => {
    if (!selectedStage) return currentOrders.slice(0, 6);
    return stageStats[selectedStage]?.orders || [];
  }, [currentOrders, selectedStage, stageStats]);

  // Demo sample loader
  const handleLoadDemo = () => {
    const today = new Date().toISOString().split("T")[0];
    const demos: OrderItem[] = [
      {
        id: "demo-ord-1",
        customerName: "Elena Rostova",
        customerContact: "elena@example.com",
        status: "Crocheting",
        deliveryMethod: "shipping",
        yarnColorName: "Toffee Cream Tweed",
        customPrice: 165,
        date: today,
        notes: "Chelsea Tote with brass rings"
      },
      {
        id: "demo-ord-2",
        customerName: "Marcus Vance",
        customerContact: "(415) 555-0192",
        status: "Crocheting",
        deliveryMethod: "pickup",
        yarnColorName: "Oatmeal Chenille",
        customPrice: 140,
        date: today,
        notes: "Studio hand-off requested Friday"
      },
      {
        id: "demo-ord-3",
        customerName: "Sophia Lin",
        customerContact: "sophia@designer.io",
        status: "Paid & Complete",
        deliveryMethod: "shipping",
        yarnColorName: "Natural Ecru",
        customPrice: 185,
        date: today,
        shippingFee: 10,
        notes: "Shipped via Priority Mail with tracking"
      },
      {
        id: "demo-ord-4",
        customerName: "Camila Ortiz",
        customerContact: "camila@artisan.co",
        status: "Paid & Complete",
        deliveryMethod: "shipping",
        yarnColorName: "Charcoal Luxe",
        customPrice: 155,
        date: today,
        shippingFee: 10,
        notes: "Fulfilled and package in transit"
      },
      {
        id: "demo-ord-5",
        customerName: "Brianna Taylor",
        customerContact: "brianna@gmail.com",
        status: "Paid & Complete",
        deliveryMethod: "pickup",
        yarnColorName: "Blush Mauve",
        customPrice: 120,
        date: today,
        notes: "Collected at Studio door"
      },
      {
        id: "demo-ord-6",
        customerName: "Hannah Kim",
        customerContact: "hannah@kimstudio.org",
        status: "Unpaid & Complete",
        deliveryMethod: "pickup",
        yarnColorName: "Sage Velvet",
        customPrice: 135,
        isReservation: true,
        date: today,
        notes: "Ready on pickup shelf"
      },
      {
        id: "demo-ord-7",
        customerName: "Jordan Bailey",
        customerContact: "jordan@bailey.me",
        status: "Placed",
        deliveryMethod: "shipping",
        yarnColorName: "Midnight Navy",
        customPrice: 175,
        date: today,
        notes: "New commission request"
      },
      {
        id: "demo-ord-8",
        customerName: "Derek Chen",
        customerContact: "derek@studio.com",
        status: "Delayed",
        deliveryMethod: "shipping",
        yarnColorName: "Copper Chunky Cotton",
        customPrice: 150,
        date: today,
        notes: "Awaiting yarn dye lot replenishment"
      }
    ];
    setDemoOrders(demos);
  };

  const handleClearDemo = () => {
    setDemoOrders(null);
    setSelectedStage(null);
  };

  return (
    <div id="order-status-dashboard" className="bg-white rounded-2xl border border-stone-200 shadow-2xs p-5 sm:p-6 mb-8 transition-all">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-stone-100">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-1.5 bg-stone-100 text-stone-700 rounded-lg text-sm font-semibold flex items-center justify-center">
              📊
            </span>
            <h3 className="text-base sm:text-lg font-serif font-bold text-stone-900 tracking-tight">
              Order Status & Fulfillment Pipeline
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200/80">
              {totalOrdersCount} Total {totalOrdersCount === 1 ? "Order" : "Orders"}
            </span>
            {demoOrders && (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-purple-50 text-purple-700 border border-purple-200">
                Preview Mode
              </span>
            )}
          </div>
          <p className="text-xs text-stone-500 mt-1">
            Visual breakdown of orders across production stages: Crocheting on hook, Shipped dispatch, and Local Studio Pickup.
          </p>
        </div>

        {/* View Toggles & Actions */}
        <div className="flex items-center gap-2 self-start md:self-auto shrink-0 flex-wrap">
          <div className="inline-flex items-center p-1 bg-stone-100 rounded-xl border border-stone-200 text-xs font-semibold">
            <button
              onClick={() => setActiveTab("bar")}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                activeTab === "bar"
                  ? "bg-white text-stone-900 shadow-2xs font-bold"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              📊 Bar Chart
            </button>
            <button
              onClick={() => setActiveTab("pie")}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                activeTab === "pie"
                  ? "bg-white text-stone-900 shadow-2xs font-bold"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              🍩 Distribution
            </button>
          </div>

          {onNavigate && (
            <button
              onClick={() => onNavigate("orders")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <span>View Orders</span>
              <span>→</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Summary Pill Highlights */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-4">
        <div className="px-3.5 py-2.5 rounded-xl bg-stone-50/80 border border-stone-200/60 flex items-center justify-between">
          <span className="text-xs text-stone-500 font-medium">In Workshop</span>
          <span className="text-sm font-bold font-serif text-amber-800">{inProgressCount} active</span>
        </div>
        <div className="px-3.5 py-2.5 rounded-xl bg-stone-50/80 border border-stone-200/60 flex items-center justify-between">
          <span className="text-xs text-stone-500 font-medium">Fulfilled</span>
          <span className="text-sm font-bold font-serif text-emerald-800">{fulfilledCount} ready/sent</span>
        </div>
        <div className="px-3.5 py-2.5 rounded-xl bg-stone-50/80 border border-stone-200/60 flex items-center justify-between">
          <span className="text-xs text-stone-500 font-medium">Crocheting</span>
          <span className="text-sm font-bold font-serif text-stone-900">{stageStats.Crocheting.count} on hook</span>
        </div>
        <div className="px-3.5 py-2.5 rounded-xl bg-stone-50/80 border border-stone-200/60 flex items-center justify-between">
          <span className="text-xs text-stone-500 font-medium">Shipped / Pickup</span>
          <span className="text-sm font-bold font-serif text-stone-900">{stageStats.Shipped.count} / {stageStats.Pickup.count}</span>
        </div>
      </div>

      {/* Stage Cards: Clickable for filter */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-5">
        {chartData.map((item) => {
          const isSelected = selectedStage === item.stage;
          const percentage = totalOrdersCount > 0 ? Math.round((item.count / totalOrdersCount) * 100) : 0;

          return (
            <button
              key={item.stage}
              onClick={() => setSelectedStage(isSelected ? null : item.stage)}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative overflow-hidden group ${
                isSelected
                  ? "border-stone-900 bg-stone-900 text-white shadow-sm ring-2 ring-stone-900/10"
                  : "border-stone-200/80 bg-stone-50/60 hover:bg-stone-50 hover:border-stone-300"
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-base">{item.icon}</span>
                <span
                  className="w-2.5 h-2.5 rounded-full ring-2 ring-white/50"
                  style={{ backgroundColor: item.color }}
                />
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className={`text-2xl font-bold font-serif leading-none ${isSelected ? "text-white" : "text-stone-900"}`}>
                  {item.count}
                </span>
                <span className={`text-[11px] font-mono ${isSelected ? "text-stone-300" : "text-stone-400"}`}>
                  ({percentage}%)
                </span>
              </div>

              <div className={`text-xs font-bold mt-1 tracking-tight ${isSelected ? "text-amber-200" : "text-stone-800"}`}>
                {item.displayName}
              </div>

              <div className={`text-[10px] mt-0.5 line-clamp-1 ${isSelected ? "text-stone-300" : "text-stone-400"}`}>
                {item.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Recharts Visual Section */}
      <div className="bg-stone-50/70 border border-stone-200/60 rounded-xl p-4 mb-4">
        {totalOrdersCount === 0 ? (
          <div className="py-12 px-4 text-center">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center text-xl mb-3 border border-amber-200/60">
              📊
            </div>
            <h4 className="text-sm font-bold text-stone-800">No Studio Orders Logged Yet</h4>
            <p className="text-xs text-stone-500 max-w-md mx-auto mt-1 mb-4">
              When client orders are created or purchased, this dashboard tracks stage volumes like Crocheting on hook, Shipped transit, and Local Pickup.
            </p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <button
                onClick={handleLoadDemo}
                className="px-3.5 py-1.5 rounded-xl bg-amber-900 hover:bg-amber-950 text-white text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
              >
                Load Sample Orders Preview
              </button>
              {onNavigate && (
                <button
                  onClick={() => onNavigate("orders")}
                  className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Create New Order
                </button>
              )}
            </div>
          </div>
        ) : activeTab === "bar" ? (
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 15, right: 15, left: -20, bottom: 25 }}
                onClick={(data: any) => {
                  if (data && data.activePayload && data.activePayload[0]) {
                    const stage = data.activePayload[0].payload.stage;
                    setSelectedStage(prev => prev === stage ? null : stage);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E7E5E4" />
                <XAxis
                  dataKey="displayName"
                  tickLine={false}
                  axisLine={{ stroke: "#D6D3D1" }}
                  tick={{ fill: "#44403C", fontSize: 12, fontWeight: 600 }}
                  interval={0}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={{ stroke: "#D6D3D1" }}
                  tick={{ fill: "#78716C", fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: "rgba(231, 229, 228, 0.45)" }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload;
                    return (
                      <div className="bg-stone-900 text-white p-3 rounded-xl shadow-xl border border-stone-800 text-xs min-w-[170px]">
                        <div className="flex items-center justify-between gap-2 font-bold mb-1 border-b border-stone-800 pb-1.5">
                          <span className="flex items-center gap-1.5">
                            <span>{item.icon}</span>
                            <span className="text-amber-200 font-serif text-sm">{item.displayName}</span>
                          </span>
                          <span className="px-1.5 py-0.2 rounded text-[10px] bg-stone-800 text-stone-300 font-mono">
                            {item.count} {item.count === 1 ? "order" : "orders"}
                          </span>
                        </div>
                        <div className="text-stone-300 text-[11px] mt-1 flex justify-between">
                          <span>Stage Value:</span>
                          <span className="font-mono font-bold text-white">${item.totalValue.toFixed(2)}</span>
                        </div>
                        <div className="text-stone-400 text-[10px] mt-1 italic">
                          {item.desc}
                        </div>
                        <div className="mt-2 text-[9px] text-amber-300/80 uppercase font-semibold tracking-wider">
                          Click to filter orders below
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={60}>
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={`bar-${idx}`}
                      fill={entry.color}
                      opacity={selectedStage && selectedStage !== entry.stage ? 0.3 : 1}
                      className="cursor-pointer transition-opacity"
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-64 sm:h-72 w-full flex flex-col sm:flex-row items-center justify-center gap-6">
            <div className="w-full sm:w-1/2 h-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData.filter(d => d.count > 0)}
                    dataKey="count"
                    nameKey="displayName"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    onClick={(entry: any) => {
                      if (entry && entry.stage) {
                        setSelectedStage(prev => prev === entry.stage ? null : entry.stage);
                      }
                    }}
                  >
                    {chartData.filter(d => d.count > 0).map((entry, index) => (
                      <Cell
                        key={`pie-${index}`}
                        fill={entry.color}
                        opacity={selectedStage && selectedStage !== entry.stage ? 0.3 : 1}
                        className="cursor-pointer transition-opacity"
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const item = payload[0].payload;
                      return (
                        <div className="bg-stone-900 text-white p-2.5 rounded-xl shadow-xl border border-stone-800 text-xs">
                          <div className="flex items-center gap-1.5 font-bold">
                            <span>{item.icon}</span>
                            <span>{item.displayName}</span>
                          </div>
                          <div className="text-stone-300 mt-1">
                            Orders: <strong className="text-white font-mono">{item.count}</strong> ({totalOrdersCount > 0 ? Math.round((item.count / totalOrdersCount) * 100) : 0}%)
                          </div>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="w-full sm:w-1/2 flex flex-col justify-center space-y-2 pr-4">
              <h5 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                Fulfillment Share
              </h5>
              {chartData.map((item) => (
                <div
                  key={item.stage}
                  onClick={() => setSelectedStage(prev => prev === item.stage ? null : item.stage)}
                  className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition-colors ${
                    selectedStage === item.stage ? "bg-stone-200/70 font-bold" : "hover:bg-stone-100"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="text-stone-700">{item.icon} {item.displayName}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-stone-900 font-semibold">
                    <span>{item.count}</span>
                    <span className="text-[10px] text-stone-400 font-normal">
                      ({totalOrdersCount > 0 ? Math.round((item.count / totalOrdersCount) * 100) : 0}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Selected Stage / Breakdown Orders List */}
      {totalOrdersCount > 0 && (
        <div className="pt-2">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                {selectedStage ? `Orders in "${selectedStage}" Stage` : "Recent Pipeline Orders"}
              </h4>
              <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-stone-100 text-stone-600">
                {filteredOrders.length}
              </span>
            </div>
            {selectedStage && (
              <button
                onClick={() => setSelectedStage(null)}
                className="text-xs text-stone-500 hover:text-stone-900 underline cursor-pointer"
              >
                Show All Stages
              </button>
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="p-4 text-center rounded-xl bg-stone-50 border border-stone-200/50 text-xs text-stone-500">
              No orders currently in the {selectedStage} stage.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredOrders.slice(0, 6).map((order) => {
                const stage = getOrderStage(order);
                const stageConfig = chartData.find(c => c.stage === stage);
                const price = typeof order.customPrice === "number" ? order.customPrice : parseFloat(String(order.customPrice || 0)) || 0;

                return (
                  <div
                    key={order.id}
                    onClick={() => {
                      if (onSelectOrder) onSelectOrder(order.id);
                      else if (onNavigate) onNavigate("orders");
                    }}
                    className="p-3 rounded-xl bg-white border border-stone-200/80 hover:border-stone-300 hover:shadow-xs transition-all flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-stone-900 text-xs truncate">
                          {order.customerName || "Customer Order"}
                        </span>
                        {order.deliveryMethod === "pickup" ? (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            🛍️ Studio Pickup
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                            🚚 Shipping
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-stone-500 mt-0.5 truncate">
                        {order.yarnColorName && <span>🧶 {order.yarnColorName}</span>}
                        {order.date && <span>• {order.date}</span>}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-bold font-mono text-stone-900">
                        ${price.toFixed(2)}
                      </div>
                      <span className={`inline-block mt-0.5 px-2 py-0.2 rounded-full text-[10px] font-semibold border ${stageConfig?.badgeClass || "bg-stone-100 text-stone-700"}`}>
                        {order.status || stage}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {demoOrders && (
            <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
              <span className="text-stone-500 italic">Showing interactive demo preview orders</span>
              <button
                onClick={handleClearDemo}
                className="text-stone-600 hover:text-stone-900 font-semibold cursor-pointer underline"
              >
                Clear Preview Orders
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Mount helper for vanilla/bundled integration
declare global {
  interface Window {
    OrderStatusDashboard: typeof OrderStatusDashboard;
    renderOrderStatusDashboard: (containerOrId?: string | HTMLElement, props?: OrderStatusDashboardProps) => void;
    unmountOrderStatusDashboard: (containerOrId?: string | HTMLElement) => void;
  }
}

window.renderOrderStatusDashboard = function (containerOrId?: string | HTMLElement, props: OrderStatusDashboardProps = {}) {
  let el: HTMLElement | null = null;
  if (typeof containerOrId === "string") {
    el = document.getElementById(containerOrId);
  } else if (containerOrId instanceof HTMLElement) {
    el = containerOrId;
  }
  if (!el) {
    el = document.getElementById("hc-order-status-dashboard-root");
    if (!el) {
      el = document.createElement("div");
      el.id = "hc-order-status-dashboard-root";
      document.body.appendChild(el);
    }
  }
  const target = el as HTMLElement & { _reactRoot?: ReactDOM.Root };
  if (!target._reactRoot) {
    target._reactRoot = ReactDOM.createRoot(target);
  }
  target._reactRoot.render(React.createElement(OrderStatusDashboard, props));
};

window.unmountOrderStatusDashboard = function (containerOrId?: string | HTMLElement) {
  let el: HTMLElement | null = null;
  if (typeof containerOrId === "string") {
    el = document.getElementById(containerOrId);
  } else if (containerOrId instanceof HTMLElement) {
    el = containerOrId;
  } else {
    el = document.getElementById("hc-order-status-dashboard-root");
  }
  if (!el) return;
  const target = el as HTMLElement & { _reactRoot?: ReactDOM.Root };
  if (target && target._reactRoot) {
    target._reactRoot.unmount();
    delete target._reactRoot;
  }
};

window.OrderStatusDashboard = OrderStatusDashboard;
