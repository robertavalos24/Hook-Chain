/**
 * A ready-made bag's shape and handle, as the admin shows them.
 *
 * The "Edit bag" pop-up used to fill in "Sam Clutch" (or "Chelsea") and a "Standard" handle for any
 * bag that had none saved, show "Sam Clutch" for every shape it did not know, and save what it had
 * filled in. These checks hold the rule that replaced it: show what was saved, or else what the bag's
 * own name says, or else nothing.
 *
 * Run with: npm run test:bag-shape
 */
import assert from "node:assert/strict";
import {
  BAG_SHAPES, OTHER_SHAPE, bagHandle, bagShape, bagSummary, handleChoices, handleLabel, shapeChoices, shapeLabel,
} from "../src/lib/bagShape";
import { bagDetails } from "../src/lib/bagDetails";

// ---------- The shape ----------

// A shape that was saved for the bag is shown as it is.
assert.equal(bagShape({ baseModel: "Chelsea Mini", name: "Chelsea - Black" }), "Chelsea Mini", "a saved shape is kept, even when the name is less exact");
assert.equal(bagShape({ baseModel: "Ella B", name: "Sam Clutch - Red" }), "Ella B", "a shape chosen on purpose is kept");
assert.equal(bagShape({ baseModel: "  Ella B ", name: "Ella B - Floral" }), "Ella B", "spaces around a saved shape are dropped");
assert.equal(bagShape({ baseModel: "Belgrave 25", name: "Market Tote" }), "Belgrave 25", "a saved shape of its own is kept");

// The "Add a bag" builder saves the Chelsea under a name of its own.
assert.equal(bagShape({ baseModel: "Chelsea Regular" }), "Chelsea", 'the builder\'s "Chelsea Regular" is a Chelsea');

// With no saved shape, the bag's own name says what it is. Longer names are tried first.
assert.equal(bagShape({ name: "Ella B - Floral" }), "Ella B", "an Ella B is an Ella B");
assert.equal(bagShape({ name: "Chelsea Mini - Black" }), "Chelsea Mini", "a Chelsea Mini is not a Chelsea");
assert.equal(bagShape({ name: "Chelsea Double - Greenish-Blue" }), "Chelsea Double", "a Chelsea Double is not a Chelsea");
assert.equal(bagShape({ name: "Chelsea - Leopard" }), "Chelsea");
assert.equal(bagShape({ name: "Chelsea Purse - Blue" }), "Chelsea");
assert.equal(bagShape({ name: "Sam Clutch w/handle - Beige" }), "Sam Clutch");
assert.equal(bagShape({ name: "  sam clutch - red" }), "Sam Clutch", "capitals and spaces in the name do not matter");

// The builder has no "Ella B", so the shop's Ella B bags were saved as a custom shape. The name is more exact.
assert.equal(bagShape({ baseModel: "Custom Bag", name: "Ella B - Floral" }), "Ella B", "a custom shape whose name says Ella B is an Ella B");
assert.equal(bagShape({ baseModel: "Custom Silhouette", name: "Ella B - Pore Green" }), "Ella B");
assert.equal(bagShape({ baseModel: "Custom Bag", name: "Market Tote - Red" }), OTHER_SHAPE, "a custom shape with a name of its own stays a custom shape");
assert.equal(bagShape({ baseModel: "custom bag" }), OTHER_SHAPE, "capitals in the saved value do not matter");

// The old pop-up filled in plain "Chelsea" for every bag with Chelsea in its name. The name is more exact.
assert.equal(bagShape({ baseModel: "Chelsea", name: "Chelsea Double - Greenish-Blue" }), "Chelsea Double", "a Chelsea Double saved as a Chelsea is a Chelsea Double");
assert.equal(bagShape({ baseModel: "Chelsea", name: "Chelsea Mini - Black" }), "Chelsea Mini");
assert.equal(bagShape({ baseModel: "Chelsea", name: "Chelsea - Leopard" }), "Chelsea");

// Words that only say "this is a ready-made bag" are not a shape.
assert.equal(bagShape({ baseModel: "Ready-Made Items", name: "Sam Clutch - Black" }), "Sam Clutch");
assert.equal(bagShape({ baseModel: "Ready-Made Bags", name: "Market Tote" }), "", "no shape is made up from them");

// A bag whose shape nobody saved and whose name does not say is shown without one. Never a guess.
assert.equal(bagShape({ name: "Market Tote - Red" }), "", "an unknown shape is left empty");
assert.equal(bagShape({}), "");
assert.equal(bagShape(null), "");
assert.equal(bagShape(undefined), "");
for (const name of ["Ella B - Floral", "Market Tote - Red", "Chelsea - Leopard", ""]) {
  assert.notEqual(bagShape({ name }), "Sam Clutch", `"${name}" is never called a Sam Clutch`);
}

// How a shape is named on screen.
assert.equal(shapeLabel(OTHER_SHAPE), "Custom shape", "the kept value for a custom shape is shown in plain words");
assert.equal(shapeLabel("Chelsea"), "Chelsea");
assert.equal(shapeLabel(""), "");

// The choices in the "Edit bag" pop-up: "Not set", the shop's shapes, a custom shape, and the bag's own
// saved shape when it is none of those, so the box never shows a shape the bag doesn't have.
const usual = shapeChoices("Chelsea");
assert.deepEqual(usual[0], { value: "", label: "Not set" }, "a bag can be left without a shape");
assert.deepEqual(usual.map((c) => c.value), ["", ...BAG_SHAPES, OTHER_SHAPE], "the shop's shapes, in order");
assert.equal(usual.find((c) => c.value === OTHER_SHAPE)?.label, "Custom shape");
assert.deepEqual([...BAG_SHAPES], ["Sam Clutch", "Chelsea", "Chelsea Mini", "Chelsea Double", "Ella B"], "every shape the shop makes can be chosen");
const own = shapeChoices("Belgrave 25");
assert.deepEqual(own[own.length - 1], { value: "Belgrave 25", label: "Belgrave 25" }, "a saved shape of its own is offered too");
assert.equal(own.length, usual.length + 1);
assert.equal(shapeChoices("").length, usual.length, "nothing is added for a bag with no shape");
for (const bag of [{ name: "Ella B - Floral", baseModel: "Custom Bag" }, { name: "Chelsea Double - Blue", baseModel: "Chelsea" }, { baseModel: "Belgrave 25" }, { name: "Market Tote" }]) {
  const shape = bagShape(bag);
  assert.ok(shapeChoices(shape).some((c) => c.value === shape), `the box can show "${shape}"`);
}

// ---------- The handle ----------

// The handle that was saved. The old pop-up filled in "Standard" by itself: that says nothing, so it is left out.
assert.equal(bagHandle({ handleStyle: "top" }), "top");
assert.equal(bagHandle({ handleStyle: " With Handle " }), "With Handle");
assert.equal(bagHandle({ handleStyle: "none" }), "none", '"no handle" is a real answer and is kept');
for (const filledIn of ["Standard", "standard", "Default", "N/A", "-", "", undefined]) {
  assert.equal(bagHandle({ handleStyle: filledIn }), "", `"${filledIn}" is not a handle`);
}
assert.equal(bagHandle(null), "");

// The "Add a bag" builder saves short codes. They are shown in the builder's own words.
assert.equal(handleLabel("inlaid"), "Handle built into the bag");
assert.equal(handleLabel("top"), "Top handle");
assert.equal(handleLabel("shoulder"), "Shoulder strap");
assert.equal(handleLabel("none"), "No handle");
assert.equal(handleLabel("With Handle"), "With Handle", "words the owner typed are shown as typed");
assert.equal(handleLabel(""), "");

const handles = handleChoices("top");
assert.deepEqual(handles.map((c) => c.value), ["", "inlaid", "top", "shoulder", "none"], "the builder's four choices, after Not set");
assert.equal(handles[0].label, "Not set");
const ownHandle = handleChoices("With Handle");
assert.deepEqual(ownHandle[ownHandle.length - 1], { value: "With Handle", label: "With Handle" }, "a handle typed earlier is offered too");
assert.equal(handleChoices("").length, handles.length);
assert.equal(handleChoices("Standard").length, handles.length, 'the filled-in "Standard" is not offered');

// ---------- The line under a bag's name ----------

assert.equal(bagSummary({ name: "Ella B - Floral", baseModel: "Custom Bag", handleStyle: "top" }), "Ella B, top handle");
assert.equal(bagSummary({ name: "Chelsea Double - Greenish-Blue", baseModel: "Chelsea", handleStyle: "Standard" }), "Chelsea Double", 'the filled-in "Standard" is not shown');
assert.equal(bagSummary({ name: "Sam Clutch - Black" }), "Sam Clutch", "no handle saved, no handle shown");
assert.equal(bagSummary({ baseModel: "Chelsea Regular", handleStyle: "shoulder" }), "Chelsea, shoulder strap", "a strap is not called a handle");
assert.equal(bagSummary({ baseModel: "Sam Clutch", handleStyle: "inlaid" }), "Sam Clutch, built-in handle");
assert.equal(bagSummary({ baseModel: "Sam Clutch", handleStyle: "none" }), "Sam Clutch, no handle");
assert.equal(bagSummary({ baseModel: "Custom Bag", handleStyle: "With Handle" }), "Custom shape, With Handle", '"handle" is not said twice');
assert.equal(bagSummary({ name: "Market Tote", handleStyle: "Long Strap" }), "Long Strap");
assert.equal(bagSummary({ name: "Market Tote", handleStyle: "Braided" }), "Braided handle");
assert.equal(bagSummary({ name: "Market Tote" }), "", "nothing known, nothing shown");
assert.equal(bagSummary(null), "");
for (const bag of [{ name: "Ella B - Floral", handleStyle: "top" }, { baseModel: "Chelsea Regular", handleStyle: "Standard" }]) {
  assert.doesNotMatch(bagSummary(bag), /[•·]/, "no dots between the facts");
  assert.doesNotMatch(bagSummary(bag), /standard/i);
}

// ---------- What shoppers read on the bag's page ----------

// The same handle choices reach the shop page, where a strap must not be called a handle.
const finishes = (bag: any) => bagDetails(bag).rows.find((row) => row.label === "Finishes")?.value ?? "";
assert.equal(finishes({ name: "Chelsea - Blue", handleStyle: "shoulder" }), "Shoulder strap", "a shoulder strap is a strap");
assert.equal(finishes({ name: "Chelsea - Blue", handleStyle: "Long Strap" }), "Long Strap", "a typed strap is shown as typed");
assert.equal(finishes({ name: "Chelsea - Blue", handleStyle: "top" }), "Top handle");
assert.equal(finishes({ name: "Chelsea - Blue", handleStyle: "Braided" }), "Braided handle");
assert.equal(finishes({ name: "Chelsea - Blue", handleStyle: "none" }), "", "no handle, nothing said");
assert.equal(finishes({ name: "Chelsea - Blue", handleStyle: "Standard" }), "", 'the filled-in "Standard" is not shown');
assert.equal(
  finishes({ name: "Chelsea - Blue", handleStyle: "shoulder", description: "Base Item: Chelsea\nAdditions: Long shoulder strap" }),
  "Long shoulder strap",
  "a strap the description already names is not said twice",
);

console.log("bag shape checks passed");
