const url = 'https://script.google.com/macros/s/AKfycby8s0nY4JtUiV8UoDWs0JI0w7tQCz7NvhPjCBEUFVd4ImDDwjp6mievOoVX5L8lrqZN/exec';
async function run() {
  try {
    const matRes = await fetch(url + '?action=getMaterials').then(r => r.json());
    console.log(matRes[0]);
  } catch (e) {
    console.error(e);
  }
}
run();
