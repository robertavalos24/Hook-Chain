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

    await esbuild.build({
      entryPoints: ["src/RecipeBuilderMatrix.tsx"],
      bundle: true,
      format: "iife",
      platform: "browser",
      outfile: "public/recipe-builder-matrix.js",
      define: {
        "process.env.NODE_ENV": JSON.stringify("production")
      }
    });

    await esbuild.build({
      entryPoints: ["src/CommissionBuilderModal.tsx"],
      bundle: true,
      format: "iife",
      platform: "browser",
      outfile: "public/commission-builder-modal.js",
      define: {
        "process.env.NODE_ENV": JSON.stringify("production")
      }
    });

    await esbuild.build({
      entryPoints: ["src/StagingAndAdminBar.tsx"],
      bundle: true,
      format: "iife",
      platform: "browser",
      outfile: "public/staging-and-admin-bar.js",
      define: {
        "process.env.NODE_ENV": JSON.stringify("production")
      }
    });

    await esbuild.build({
      entryPoints: ["src/MarketsRegisterManager.tsx"],
      bundle: true,
      format: "iife",
      platform: "browser",
      outfile: "public/markets-register-manager.js",
      define: {
        "process.env.NODE_ENV": JSON.stringify("production")
      }
    });

    await esbuild.build({
      entryPoints: ["src/InspirationSocialManager.tsx"],
      bundle: true,
      format: "iife",
      platform: "browser",
      outfile: "public/inspiration-social-manager.js",
      define: {
        "process.env.NODE_ENV": JSON.stringify("production")
      }
    });

    await esbuild.build({
      entryPoints: ["src/StudioSettingsHub.tsx"],
      bundle: true,
      format: "iife",
      platform: "browser",
      outfile: "public/studio-settings-hub.js",
      define: {
        "process.env.NODE_ENV": JSON.stringify("production")
      }
    });

    await esbuild.build({
      entryPoints: ["src/ReadyMadeBuilderModal.tsx"],
      bundle: true,
      format: "iife",
      platform: "browser",
      outfile: "public/ready-made-builder-modal.js",
      define: {
        "process.env.NODE_ENV": JSON.stringify("production")
      }
    });

    if (fs.existsSync("dist")) {
      fs.copyFileSync("public/order-status-dashboard.js", "dist/order-status-dashboard.js");
      fs.copyFileSync("public/recipe-builder-matrix.js", "dist/recipe-builder-matrix.js");
      fs.copyFileSync("public/commission-builder-modal.js", "dist/commission-builder-modal.js");
      fs.copyFileSync("public/staging-and-admin-bar.js", "dist/staging-and-admin-bar.js");
      fs.copyFileSync("public/markets-register-manager.js", "dist/markets-register-manager.js");
      fs.copyFileSync("public/inspiration-social-manager.js", "dist/inspiration-social-manager.js");
      fs.copyFileSync("public/studio-settings-hub.js", "dist/studio-settings-hub.js");
      fs.copyFileSync("public/ready-made-builder-modal.js", "dist/ready-made-builder-modal.js");
    }

    console.log("All Hook & Chain modules bundled successfully");
  } catch (err) {
    console.error("Failed to bundle dashboards:", err);
    process.exit(1);
  }
}

buildDashboard();
