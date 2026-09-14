import esbuild from "esbuild";
import fs from "fs";

async function buildDashboard() {
  try {
    const commonOpts = {
      bundle: true,
      minify: true,
      format: "iife",
      platform: "browser",
      define: {
        "process.env.NODE_ENV": JSON.stringify("production")
      }
    };

    await esbuild.build({
      ...commonOpts,
      entryPoints: ["src/OrderStatusDashboard.tsx"],
      outfile: "public/order-status-dashboard.js",
    });
    await esbuild.build({
      ...commonOpts,
      entryPoints: ["src/AdminRecipePicker.tsx"],
      outfile: "public/admin-recipe-picker.js",
      external: ["react", "react-dom"],
      jsx: "transform",
      jsxFactory: "window.HookAndChainReact.createElement",
      jsxFragment: "window.HookAndChainReact.Fragment",
      tsconfigRaw: `{ "compilerOptions": { "jsx": "react" } }`,
    });

    await esbuild.build({
      ...commonOpts,
      entryPoints: ["src/RecipeBuilderMatrix.tsx"],
      outfile: "public/recipe-builder-matrix.js",
    });

    await esbuild.build({
      ...commonOpts,
      entryPoints: ["src/CommissionBuilderModal.tsx"],
      outfile: "public/commission-builder-modal.js",
    });

    await esbuild.build({
      ...commonOpts,
      entryPoints: ["src/StagingAndAdminBar.tsx"],
      outfile: "public/staging-and-admin-bar.js",
    });

    await esbuild.build({
      ...commonOpts,
      entryPoints: ["src/MarketsRegisterManager.tsx"],
      outfile: "public/markets-register-manager.js",
    });

    await esbuild.build({
      ...commonOpts,
      entryPoints: ["src/InspirationSocialManager.tsx"],
      outfile: "public/inspiration-social-manager.js",
    });

    await esbuild.build({
      ...commonOpts,
      entryPoints: ["src/StudioSettingsHub.tsx"],
      outfile: "public/studio-settings-hub.js",
    });

    await esbuild.build({
      ...commonOpts,
      entryPoints: ["src/ReadyMadeBuilderModal.tsx"],
      outfile: "public/ready-made-builder-modal.js",
    });

    if (fs.existsSync("dist")) {
      fs.copyFileSync("public/order-status-dashboard.js", "dist/order-status-dashboard.js");
      fs.copyFileSync("public/admin-recipe-picker.js", "dist/admin-recipe-picker.js");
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
