import React, { useState, useEffect } from 'react';
import { useAppContext } from '../store';
import { Package, Truck, CheckCircle2, Clock, Sparkles, ArrowLeft, Scissors, Box, Search, ExternalLink } from 'lucide-react';
import { Order } from '../types';
import { ModeToggle } from './ThemeSwitcher';
import { useTheme } from '../context/ThemeContext';

export function CustomerOrderTracker({ orderId: initialOrderId, onExit }: { orderId: string, onExit: () => void }) {
  const { orders, recipes, materials } = useAppContext();
  const { mode } = useTheme();
  const [currentLookupId, setCurrentLookupId] = useState(initialOrderId || '');
  const [searchInput, setSearchInput] = useState('');
  
  // Find order by full ID, short suffix, or case-insensitive match
  const order = orders.find(o => {
    if (!currentLookupId) return false;
    const cleanLookup = currentLookupId.trim().toLowerCase();
    const orderIdLower = o.id.toLowerCase();
    return (
      orderIdLower === cleanLookup ||
      orderIdLower.endsWith(cleanLookup) ||
      o.id.slice(-6).toLowerCase() === cleanLookup.replace('#', '').toLowerCase() ||
      (o.customerName && o.customerName.toLowerCase() === cleanLookup) ||
      (o.customerContact && o.customerContact.toLowerCase() === cleanLookup)
    );
  });

  const recipe = order ? recipes.find(r => r.id === order.recipeId) : null;
  const material = order && !recipe ? materials.find(m => m.id === order.recipeId) : null;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setCurrentLookupId(searchInput.trim());
    }
  };

  if (!order) {
    return (
      <div className="min-h-screen bg-stone-50 text-stone-900 flex items-center justify-center p-4 transition-colors">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full text-center border border-stone-200/80 relative">
          <div className="flex justify-end -mt-2 -mr-2 mb-2">
            <ModeToggle />
          </div>
          <div className="w-16 h-16 bg-purple-500/10 text-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <Search size={26} />
          </div>
          <h2 className="text-2xl font-serif text-stone-900 mb-2">Track Your Order</h2>
          <p className="text-stone-500 text-sm mb-6">
            Enter your order reference code or email/phone number to check your handcrafted item's status.
          </p>

          <form onSubmit={handleSearchSubmit} className="space-y-3 mb-6">
            <input 
              type="text" 
              placeholder="e.g. Order # or 6-digit code"
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-900 font-medium focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500"
              autoFocus
            />
            <button
              type="submit"
              className="w-full py-3 bg-stone-900 hover:bg-stone-800 text-white rounded-xl font-semibold text-sm transition-colors shadow-md cursor-pointer"
            >
              Find Order
            </button>
          </form>

          <button 
            onClick={onExit}
            className="text-stone-500 hover:text-stone-800 text-sm font-medium transition-colors cursor-pointer"
          >
            ← Back to Storefront
          </button>
        </div>
      </div>
    );
  }

  const steps = [
    { status: 'Placed', icon: Sparkles, label: 'Order Received', desc: 'Your request is in the queue.' },
    { status: 'Crocheting', icon: Scissors, label: 'Crocheting', desc: 'Crafting your custom piece with love.' },
    { status: 'Complete', icon: Box, label: 'Finished', desc: 'Final details and packaging complete.' }
  ];

  let currentStepIndex = steps.findIndex(s => s.status === order.status);
  if (order.status === 'Paid & Complete' || order.status === 'Unpaid & Complete') {
    currentStepIndex = 2;
  }
  // Default to Placed if unknown status
  const activeIndex = currentStepIndex >= 0 ? currentStepIndex : 0;

  const defaultPrice = recipe ? (recipe.retailPrice || 0) : (material ? ((material.retailSurcharge || 0) + (material.unitCost || 0)) : 0);
  const orderPrice = order.customPrice !== undefined && order.customPrice !== null
    ? order.customPrice
    : defaultPrice;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col items-center py-12 px-4 sm:px-6 transition-colors">
      <div className="w-full max-w-2xl">
        <div className="flex items-center justify-between mb-8">
          <button 
            onClick={onExit}
            className="inline-flex items-center gap-2 text-stone-500 hover:text-stone-900 transition-colors text-sm font-medium cursor-pointer"
          >
            <ArrowLeft size={16} />
            Back to Store
          </button>

          <ModeToggle />
        </div>

        <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-stone-200/80">
          <div className="bg-stone-900 p-8 sm:p-10 text-white text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-10">
              <Package size={120} />
            </div>
            
            <div className="relative z-10">
              <span className="inline-block px-3 py-1 bg-white/10 rounded-full text-xs font-semibold tracking-wider uppercase mb-4 backdrop-blur-sm">
                Live Order Tracker
              </span>
              <h1 className="text-3xl sm:text-4xl font-serif font-bold mb-2">
                {recipe?.name || material?.name || 'Custom Bag Order'}
              </h1>
              <p className="text-stone-400 text-sm flex items-center justify-center gap-2">
                <span>Order #{order.id.slice(-6).toUpperCase()}</span>
                <span className="w-1 h-1 rounded-full bg-stone-600"></span>
                <span>{new Date(order.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
              </p>
            </div>
          </div>

          <div className="p-8 sm:p-10">
            <div className="mb-10 text-center">
              <h2 className="text-lg font-medium text-stone-900">
                Hi {order.customerName.split(' ')[0] || 'there'}, here is the status of your order:
              </h2>
            </div>

            <div className="relative max-w-md mx-auto">
              {/* Progress Line */}
              <div className="absolute left-6 top-8 bottom-8 w-0.5 bg-stone-200 z-0"></div>
              
              <div className="absolute left-6 top-8 w-0.5 bg-purple-600 z-0 transition-all duration-1000 ease-in-out" style={{ 
                height: `${activeIndex === 0 ? 0 : (activeIndex / (steps.length - 1)) * 100}%` 
              }}></div>

              <div className="space-y-8 relative z-10">
                {steps.map((step, idx) => {
                  const Icon = step.icon;
                  const isCompleted = idx < activeIndex;
                  const isCurrent = idx === activeIndex;
                  const isPending = idx > activeIndex;

                  return (
                    <div key={step.status} className={`flex items-start gap-4 transition-all duration-300 ${isPending ? 'opacity-50' : 'opacity-100'}`}>
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 transition-colors duration-500 ${
                        isCompleted ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30' :
                        isCurrent ? 'bg-stone-900 text-white shadow-xl scale-110' :
                        'bg-white text-stone-300 border-2 border-stone-200'
                      }`}>
                        <Icon size={isCurrent ? 22 : 20} />
                      </div>
                      <div className="pt-2">
                        <h4 className={`text-base font-bold ${isCurrent ? 'text-stone-900' : 'text-stone-700'}`}>
                          {step.label}
                        </h4>
                        <p className={`text-sm mt-0.5 ${isCurrent ? 'text-stone-600' : 'text-stone-400'}`}>
                          {step.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-12 bg-stone-50 rounded-2xl p-6 border border-stone-200/80 space-y-2.5">
              <h5 className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-3">Order Details</h5>
              
              <div className="flex justify-between text-sm py-1.5 border-b border-stone-200/60">
                <span className="text-stone-500">Item</span>
                <span className="font-semibold text-stone-900">{recipe?.name || material?.name || 'Custom Bag'}</span>
              </div>

              {order.yarnColorName && (
                <div className="flex justify-between text-sm py-1.5 border-b border-stone-200/60">
                  <span className="text-stone-500">Colorway / Yarn</span>
                  <span className="font-semibold text-stone-900">{order.yarnColorName}</span>
                </div>
              )}

              {order.yarnType && (
                <div className="flex justify-between text-sm py-1.5 border-b border-stone-200/60">
                  <span className="text-stone-500">Fiber Type</span>
                  <span className="font-medium text-stone-800">{order.yarnType}</span>
                </div>
              )}

              <div className="flex justify-between text-sm py-1.5">
                <span className="text-stone-500">Total Price</span>
                <span className="font-bold text-stone-900">${orderPrice.toFixed(2)}</span>
              </div>
            </div>

          </div>
        </div>
        
        <div className="mt-8 text-center text-xs text-stone-400">
          <p>Questions about your custom crochet order? We're excited to craft this piece for you!</p>
        </div>
      </div>
    </div>
  );
}
