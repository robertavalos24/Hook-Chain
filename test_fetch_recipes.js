const url = 'https://script.google.com/macros/s/AKfycby8s0nY4JtUiV8UoDWs0JI0w7tQCz7NvhPjCBEUFVd4ImDDwjp6mievOoVX5L8lrqZN/exec';
fetch(url + '?action=getRecipes').then(r => r.json()).then(d => console.log(JSON.stringify(d, null, 2).slice(0, 500))).catch(console.error);
