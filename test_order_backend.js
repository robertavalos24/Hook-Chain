const url = 'https://script.google.com/macros/s/AKfycby8s0nY4JtUiV8UoDWs0JI0w7tQCz7NvhPjCBEUFVd4ImDDwjp6mievOoVX5L8lrqZN/exec';
const payload = { 
  action: 'updateOrder', 
  payload: { 
    id: 'o1787660539773', 
    actualMaterials: [{ materialId: 'm1', quantity: 2, name: 'Test Yarn', roleName: 'Main Yarn' }] 
  } 
};
fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain' },
  body: JSON.stringify(payload)
}).then(r => r.text()).then(console.log).catch(console.error);
