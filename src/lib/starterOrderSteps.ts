/**
 * Example steps for the custom-order page.
 *
 * Settings can add these when the shop has no steps yet. Customers read every title, note, option
 * name and badge below, and are charged the extra cost shown, so this is shop wording, kept apart
 * from the admin's own wording. The owner is asked before they are added.
 */

export type StarterOrderStep = {
  id: string;
  title: string;
  description: string;
  selectionType: "single" | "multi";
  isRequired: boolean;
  order: number;
  options: Array<{ id: string; name: string; surcharge: number; badge?: string; isActive: boolean }>;
};

export const STARTER_ORDER_STEPS: StarterOrderStep[] = [
  {
    id: "step_example_bottom",
    title: "Bottom Style & Silhouette",
    description: "Choose the structural base and silhouette for your bespoke piece.",
    selectionType: "single",
    isRequired: true,
    order: 0,
    options: [
      { id: "opt_base_oval", name: "Oval Flat Bottom", surcharge: 0, badge: "Classic", isActive: true },
      { id: "opt_base_box", name: "Reinforced Box Base", surcharge: 15, badge: "Structured", isActive: true },
      { id: "opt_base_round", name: "Rounded Bucket Bottom", surcharge: 10, isActive: true }
    ]
  },
  {
    id: "step_example_handle",
    title: "Handle & Strap Selection",
    description: "Select your preferred carry method and strap craftsmanship.",
    selectionType: "single",
    isRequired: true,
    order: 1,
    options: [
      { id: "opt_handle_oval", name: "Inlaid Oval Hand-Carry", surcharge: 0, badge: "Signature", isActive: true },
      { id: "opt_handle_shoulder", name: "Thick Hand-Crocheted Shoulder Strap", surcharge: 25, isActive: true },
      { id: "opt_handle_rope", name: "Braided Rope Cord", surcharge: 15, isActive: true },
      { id: "opt_handle_chain", name: "Detachable Artisan Chain", surcharge: 20, isActive: true }
    ]
  },
  {
    id: "step_example_accents",
    title: "French Accents & Embellishments",
    description: "Combine optional surface accents, sequins, and artisan finishes.",
    selectionType: "multi",
    isRequired: false,
    order: 2,
    options: [
      { id: "opt_acc_none", name: "Clean Minimalist (No Embellishments)", surcharge: 0, isActive: true },
      { id: "opt_acc_sequins", name: "French Sequin Paillettes (Hand-Strung)", surcharge: 20, badge: "Artisan", isActive: true },
      { id: "opt_acc_fringe", name: "Bohemian Edge Fringe", surcharge: 15, isActive: true },
      { id: "opt_acc_charms", name: "Handcrafted Stitch Charms", surcharge: 10, isActive: true }
    ]
  }
];
