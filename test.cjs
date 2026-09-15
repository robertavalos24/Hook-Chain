fetch("http://localhost:3000/api/variations", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Test", surcharge: 10, isActive: true })
}).then(res => res.json()).then(console.log);
