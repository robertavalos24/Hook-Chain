const url = 'https://script.google.com/macros/s/AKfycby8s0nY4JtUiV8UoDWs0JI0w7tQCz7NvhPjCBEUFVd4ImDDwjp6mievOoVX5L8lrqZN/exec';
const payload = { 
  action: 'updateMaterial', 
  payload: {
    id: 'm1787627949367',
    name: 'Dark Handle',
    category: 'Hardware',
    unitCost: 2.5,
    stock: 4,
    unit: 'pcs',
    lowStockThreshold: 0,
    link: 'https://amazon.com/test'
  }
};
fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain' },
  body: JSON.stringify(payload)
}).then(r => r.json()).then(console.log).catch(console.error);
