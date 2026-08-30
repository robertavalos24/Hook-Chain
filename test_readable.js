const url = 'https://script.google.com/macros/s/AKfycby8s0nY4JtUiV8UoDWs0JI0w7tQCz7NvhPjCBEUFVd4ImDDwjp6mievOoVX5L8lrqZN/exec';
const payload = { 
  action: 'updateRecipe', 
  payload: { 
    id: 'r1787629183219', 
    name: 'Chelsea - Test', 
    retailPrice: 25, 
    notes: null, 
    materials: [{ materialId: 'm1', quantity: 2 }],
    materialsReadable: "Yarn (2) + Clasp (1)"
  } 
};
fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain' },
  body: JSON.stringify(payload)
}).then(r => r.text()).then(console.log).catch(console.error);
