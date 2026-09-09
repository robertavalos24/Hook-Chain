import esbuild from "esbuild";
import fs from "fs";

async function buildDashboard() {
  try {
    await esbuild.build({
      entryPoints: ["src/OrderStatusDashboard.tsx"],
      bundle: true,
      format: "iife",
      platform: "browser",
      outfile: "public/order-status-dashboard.js",
      define: {
        "process.env.NODE_ENV": JSON.stringify("production")
      }
    });

    if (fs.existsSync("dist")) {
      fs.copyFileSync("public/order-status-dashboard.js", "dist/order-status-dashboard.js");
    }

    console.log("OrderStatusDashboard bundled successfully to public/order-status-dashboard.js");
  } catch (err) {
    console.error("Failed to bundle OrderStatusDashboard:", err);
    process.exit(1);
  }
}

buildDashboard();
