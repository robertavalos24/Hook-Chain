const url = 'https://script.google.com/macros/s/AKfycby8s0nY4JtUiV8UoDWs0JI0w7tQCz7NvhPjCBEUFVd4ImDDwjp6mievOoVX5L8lrqZN/exec';
fetch(url + '?action=getOrders').then(r => r.json()).then(d => {
  const o = d[0];
  if(!o) return;
  const payload = { 
    action: 'updateOrder', 
    payload: { 
      id: o.id, 
      actualMaterials: 'Test Yarn (2) |JSON| [{"materialId":"m1","quantity":2}]' 
    } 
  };
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(payload)
  }).then(r => r.text()).then(console.log);
}).catch(console.error);
