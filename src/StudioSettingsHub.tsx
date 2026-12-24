import * as React from 'react';
import { useEffect, useRef, useState } from "react";
import {
  Settings, HardDrive, RefreshCw, Plus, Trash2, CheckCircle2, Download, Upload, Info, Sliders, ArrowUp, ArrowDown,
  Layers, Check, Eye, Share2, Users, AlertCircle, AlertTriangle, Camera, Heart, Quote
} from "lucide-react";
import CloseButton from "./components/CloseButton";
import CloseOnEscape from "./components/CloseOnEscape";
import { DEFAULT_SAM_CLUTCH_IMAGE } from "./constants/images";
import { dollars } from "./lib/money";
import type { PriceBuilderAddOn, PriceBuilderBagStyle } from "./lib/priceBuilder";
import {
  ABOUT_PAGE_PHOTO, SETTINGS_PARTS, afterSave, bagsForSteps, changedParts, firstPhotoChoices, inWords, isShopStyle, loadSettings, photoLinkProblem,
  readSettingsFile, saveSettings, settingsFile, unsaved,
  type CustomerQuote, type FirstPhotoChoice, type SettingsPart, type ShopSettings
} from "./lib/settingsForm";
import { normalizeInstagramUrl } from "./lib/socialLinks";
import { STARTER_ORDER_STEPS } from "./lib/starterOrderSteps";
import { NOT_SAVED, changedBoxes, createChangeQueue, readReply, sendSave, whyNotSaved, whyNotSent, type SaveReply } from "./lib/studioSave";
import { useNewId } from "./lib/useNewId";
import { BUILDER_SHAPES, firstShape } from "./ReadyMadeBuilderModal";
import { optimizeCloudinaryUrl, photoAtWidth } from "./utils/cloudinary";

/**
 * What the home page shows when the first photo's caption or badge is left blank. Customers read
 * these, so they are shop wording, not admin wording.
 */
const BLANK_CAPTION = "Bespoke Silhouette";
const BLANK_BADGE = "Signature Heirloom";

/** The settings behind a tab. The other tabs save each change by itself. */
const PARTS_ON: Record<string, SettingsPart[]> = {
  general: ["general", "socials"],
  price_builder: ["price-builder"],
  hero: ["hero"],
  story: ["story"]
};

const SOCIAL_BOXES: Array<{ name: keyof ShopSettings["socials"]; label: string; example: string; note?: string }> = [
  { name: "instagram", label: "Instagram link or name", example: "https://www.instagram.com/hook_an_chain or @hook_an_chain" },
  { name: "handle", label: "Instagram name to show", example: "@hook_an_chain", note: "Shown next to the word Instagram." },
  { name: "tiktok", label: "TikTok link", example: "https://www.tiktok.com/@hookandchain2", note: "With this box empty, the shop's usual TikTok link is shown." },
  { name: "etsy", label: "Etsy link", example: "https://www.etsy.com/shop/HookandChainStudio", note: "With this box empty, the shop's usual Etsy link is shown." },
  { name: "pinterest", label: "Pinterest link", example: "https://www.pinterest.com/yourname", note: "With this box empty, no Pinterest link is shown." },
  { name: "facebook", label: "Facebook link", example: "https://www.facebook.com/yourpage", note: "With this box empty, no Facebook link is shown." }
];

interface StepOption {
  id: string;
  name: string;
  surcharge: number;
  imageUrl?: string | null;
  badge?: string;
  isActive: boolean;
}

interface OrderStep {
  id: string;
  title: string;
  description?: string;
  targetBag?: string;
  targetBags?: string[];
  order: number;
  selectionType: "single" | "multi";
  isRequired: boolean;
  options: StepOption[];
}

interface Backup {
  id: string;
  createdAt: string;
  sizeBytes: number;
}

/** The bags whose customers are asked this step, or "all". */
const stepBags = (step: OrderStep): string[] => (step.targetBags?.length ? step.targetBags : [step.targetBag || "all"]);
const placeOf = (step: { order: number }) => Number(step.order) || 0;
/** What the "Edit" form of a step holds. */
const stepBoxes = (step: OrderStep) => ({ id: step.id, title: step.title, description: step.description || "", bags: stepBags(step) });

const FROM_PRICES_PAGE = "Change this on the Prices page";
const EMPTY_STYLE = { name: "", price: "", hours: "4" };
const EMPTY_ADD_ON = { name: "", price: "", hours: "0.5", type: "flat" as PriceBuilderAddOn["type"] };
const EMPTY_STEP = { title: "", description: "", bags: ["all"], selectionType: "single" as OrderStep["selectionType"], isRequired: true };
const EMPTY_OPTION = { name: "", surcharge: "", image: "", badge: "" };

/** What a number box holds, or null when it is empty. */
const asNumber = (typed: string): number | null => (typed.trim() && Number.isFinite(Number(typed)) ? Number(typed) : null);
const dayAndTime = (at: string) =>
  new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

const sizeInWords = (bytes: number) => (bytes < 1_000_000 ? `${Math.ceil(bytes / 1000)} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

/** Remembers a value in this browser. A full or blocked browser store must not stop a save. */
const keepOnThisDevice = (key: string, value: string) => {
  try { localStorage.setItem(key, value); } catch (_) {}
};

/** The shop pages in this browser show what was saved straight away. */
const tellShopPages = (saved: Partial<ShopSettings>) => {
  const tell = (key: string, event: string, value: unknown) => {
    keepOnThisDevice(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(event, { detail: value }));
  };
  if (saved.general) tell("hc_commission_deposit_percent", "hc_deposit_percent_updated", saved.general.depositPercent);
  if (saved.socials) tell("hc_studio_socials", "hc_socials_updated", saved.socials);
  if (saved.hero) tell("hc_hero_showcase", "hc_hero_updated", saved.hero);
};

const downloadFile = (name: string, content: string) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
};

/** A list from the studio's server: undefined until it is read, null when it couldn't be. */
function useFromShop<T>(at: string, pick: (body: any) => T) {
  const [value, setValue] = useState<T | null | undefined>(undefined);
  const read = async () => {
    setValue((now) => now ?? undefined);
    const { ok, body } = await readReply(fetch(at, { signal: AbortSignal.timeout?.(20_000) }));
    setValue((now) => (ok && pick(body)) || now || null);
  };
  useEffect(() => { read(); }, []);
  return { value, setValue, read };
}

/** Stands in for boxes or a list that aren't there yet, so that nothing made up is ever shown, or saved. */
const NotLoaded: React.FC<{ what: string; isLoading: boolean; tryAgain: () => void }> = ({ what, isLoading, tryAgain }) =>
  isLoading ? (
    <p role="status" className="py-16 text-center text-sm text-stone-500">Loading…</p>
  ) : (
    <div role="alert" data-testid="settings-not-loaded" className="bg-white rounded-2xl border border-stone-200 p-10 text-center">
      <AlertCircle size={32} className="mx-auto text-[#8F1D38] mb-3" aria-hidden="true" />
      <h3 className="font-serif font-bold text-stone-900 text-base mb-1">{what} couldn&apos;t be loaded</h3>
      <p className="text-sm text-stone-600 max-w-md mx-auto mb-4">Nothing has been lost. Check your connection and try again.</p>
      <button
        type="button"
        onClick={tryAgain}
        className="inline-flex items-center px-4 py-2 min-h-[44px] rounded-xl text-xs font-semibold bg-[#1C1917] text-white hover:bg-[#7A5D33] transition-colors cursor-pointer"
      >
        Try again
      </button>
    </div>
  );

/** How many customers are on the wait list of an option. */
const WaitingBadge: React.FC<{ count: number }> = ({ count }) => (
  <span
    title={`${count} ${count === 1 ? 'customer is' : 'customers are'} on the wait list for this option`}
    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors ${
      count > 0
        ? 'bg-amber-50 text-amber-900 border-amber-300 ring-1 ring-amber-200'
        : 'bg-stone-100 text-stone-500 border-stone-200'
    }`}
  >
    <Users size={10} className={count > 0 ? 'text-amber-700' : 'text-stone-400'} />
    <span>{count} waiting</span>
  </span>
);

/** Which bags a step is for: all of them, or the ones that are picked. */
const BagPicker: React.FC<{ bags: Array<{ id: string; name: string }>; picked: string[]; onPick: (picked: string[]) => void }> = ({ bags, picked, onPick }) => {
  const press = (id: string) => {
    const others = picked.filter((bag) => bag !== "all" && bag !== id);
    if (id !== "all" && !picked.includes(id)) others.push(id);
    onPick(id === "all" || !others.length ? ["all"] : others);
  };
  return (
    <div>
      <span className="block text-[11px] font-bold text-stone-700 mb-1">
        Which bags is this step for? <span className="text-[11px] text-stone-500 font-normal">(pick one or more)</span>
      </span>
      <div className="flex flex-wrap gap-1.5 mt-1">
        {[{ id: "all", name: "All bags" }, ...bags].map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={picked.includes(id)}
            onClick={() => press(id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              !picked.includes(id)
                ? "bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-400"
                : id === "all"
                  ? "bg-stone-900 text-white border-stone-900 shadow-xs"
                  : "bg-amber-800 text-white border-amber-900 shadow-xs ring-1 ring-amber-900/10"
            }`}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
};

export const StudioSettingsHub: React.FC<{ recipes: any[]; onClose: () => void }> = ({ recipes, onClose }) => {
  const [activeTab, setActiveTab] = useState("general");

  const [message, setMessage] = useState<{ text: string; isProblem: boolean } | null>(null);
  const messageTimer = useRef<ReturnType<typeof setTimeout>>();
  /** Shows one message at the bottom of Settings. A problem looks different, and stays until the next thing somebody does. */
  const say = (text: string, tone: "ok" | "problem" = "ok") => {
    clearTimeout(messageTimer.current);
    setMessage({ text, isProblem: tone === "problem" });
    if (tone === "ok") messageTimer.current = setTimeout(() => setMessage(null), Math.max(3500, text.length * 80));
  };
  useEffect(() => () => clearTimeout(messageTimer.current), []);

  // ---------- The settings, as the shop has them and as they are typed ----------

  const [inShop, setInShop] = useState<Partial<ShopSettings>>({});
  const [form, setForm] = useState<Partial<ShopSettings>>({});
  const { general, socials, hero, story, "price-builder": prices } = form;
  const [isLoading, setIsLoading] = useState(true);
  const isReady = (PARTS_ON[activeTab] || []).every((part) => form[part]);
  const allRead = SETTINGS_PARTS.every((part) => inShop[part]);

  /** Reads the settings that weren't read yet. */
  const load = async () => {
    setIsLoading(true);
    const read = await loadSettings(SETTINGS_PARTS.filter((part) => !inShop[part]));
    setInShop((now) => ({ ...read, ...now }));
    setForm((now) => ({ ...read, ...now }));
    setIsLoading(false);
  };
  useEffect(() => { load(); }, []);

  const setPart = <Part extends SettingsPart>(part: Part, typed: Partial<ShopSettings[Part]>) =>
    setForm((now) => ({ ...now, [part]: { ...now[part], ...typed } }));

  // ---------- Prices and add-ons ----------

  const [newStyle, setNewStyle] = useState(EMPTY_STYLE);
  const [newAddOn, setNewAddOn] = useState(EMPTY_ADD_ON);

  const changeStyle = (at: number, typed: Partial<PriceBuilderBagStyle>) =>
    setPart("price-builder", { bagStyles: prices.bagStyles.map((style, i) => (i === at ? { ...style, ...typed } : style)) });
  const changeAddOn = (at: number, typed: Partial<PriceBuilderAddOn>) =>
    setPart("price-builder", { addOns: prices.addOns.map((addOn, i) => (i === at ? { ...addOn, ...typed } : addOn)) });
  /** Its price is the shop's, so it is changed on the Prices page. */
  const followsShop = (each: PriceBuilderBagStyle | PriceBuilderAddOn) => Boolean(prices.followsShop && each.fromShop);
  /** The shop puts these back on the list by themselves, so the page offers no button that takes them off. */
  const isAlwaysListed = (style: PriceBuilderBagStyle) =>
    followsShop(style) ||
    isShopStyle(style.name, recipes) && inShop["price-builder"]?.bagStyles.some((saved) => saved.id === style.id && saved.name === style.name);

  const addStyle = () => {
    const { name, price, hours } = newStyle;
    if (!name.trim()) return;
    const style = { id: `style_${Date.now()}`, name: name.trim(), basePrice: asNumber(price), estimatedHours: asNumber(hours) };
    setPart("price-builder", { bagStyles: [...prices.bagStyles, style] });
    setNewStyle(EMPTY_STYLE);
  };
  const addAddOn = () => {
    const { name, price, hours, type } = newAddOn;
    if (!name.trim()) return;
    const addOn = { id: `addon_${Date.now()}`, name: name.trim(), price: asNumber(price), type, estimatedHours: asNumber(hours) };
    setPart("price-builder", { addOns: [...prices.addOns, addOn] });
    setNewAddOn(EMPTY_ADD_ON);
  };

  // ---------- About page ----------

  const changeQuote = (at: number, typed: Partial<CustomerQuote>) =>
    setPart("story", { testimonials: story.testimonials.map((quote, i) => (i === at ? { ...quote, ...typed } : quote)) });

  // ---------- Custom order steps: each change is saved by itself ----------

  const orderSteps = useFromShop<OrderStep[]>("/api/commission-steps", (body) => body.data);
  const steps = orderSteps.value;
  const waiting = useFromShop<any[]>("/api/waitlists", (body) => body.data).value;
  const bagChoices = bagsForSteps(recipes);
  const bagName = (id: string): string => [...bagChoices, ...recipes].find((bag) => bag?.id === id)?.name || id;

  const [stepFilter, setStepFilter] = useState("all");
  const [newStep, setNewStep] = useState(EMPTY_STEP);
  const newStepId = useNewId("step", Boolean(newStep.title.trim()));
  const [isAddingStep, setIsAddingStep] = useState(false);
  /** The step whose "Edit" form is open, as it is typed. */
  const [edited, setEdited] = useState<ReturnType<typeof stepBoxes> | null>(null);
  /** The option typed under a step, while its form is open. It has its id from the start, so that pressing "Add option" twice adds one. */
  const [newOption, setNewOption] = useState<(typeof EMPTY_OPTION & { id: string; stepId: string }) | null>(null);
  const [stepToDelete, setStepToDelete] = useState<OrderStep | null>(null);
  const [askAboutExampleSteps, setAskAboutExampleSteps] = useState(false);
  const [isAddingExampleSteps, setIsAddingExampleSteps] = useState(false);

  // The steps as the screen shows them right now, for taps that land before the screen redraws.
  const shownSteps = useRef<OrderStep[]>([]);
  useEffect(() => { shownSteps.current = steps || []; }, [steps]);
  const showSteps = (next: OrderStep[]) => {
    shownSteps.current = next;
    orderSteps.setValue(next);
  };
  const shownStep = (id: string) => shownSteps.current.find((step) => step.id === id);
  const stepChanges = useRef(createChangeQueue<OrderStep>()).current;
  const stepPlaces = useRef(createChangeQueue<Array<{ id: string; order: number }>>()).current;

  /**
   * Shows a change to one step straight away, saves it, and puts the step back if it was not saved. Answers false when it
   * wasn't. When a later change to the same step is still on its way, that one reports.
   */
  const changeStep = async (id: string, changes: Partial<OrderStep>, done: string): Promise<boolean> => {
    const before = shownStep(id);
    if (!before) return false;
    const show = (now: OrderStep) => showSteps(shownSteps.current.map((step) => (step.id === id ? now : step)));
    const after = { ...before, ...changes };
    show(after);
    let reply: SaveReply;
    const result = await stepChanges(id, { before, after }, async () => {
      reply = await sendSave("PUT", `/api/commission-steps/${id}`, changes);
      return reply.ok;
    });
    if (!result.done) return true;
    if ('putBack' in result) {
      show(result.putBack);
      say(whyNotSaved(reply, NOT_SAVED), "problem");
      if (reply.status === 409) orderSteps.read(); // deleted on another device
      return false;
    }
    say(done);
    return true;
  };

  const addStep = async () => {
    const title = newStep.title.trim();
    if (!title) return say("Give the step a name first.", "problem");
    setIsAddingStep(true);
    const { bags, description, ...rest } = newStep;
    const { ok, body } = await sendSave("POST", "/api/commission-steps", {
      ...rest, id: newStepId, title, description: description.trim(), targetBags: bags, options: [], order: Math.max(-1, ...shownSteps.current.map(placeOf)) + 1
    });
    setIsAddingStep(false);
    if (!ok || !body.data) return say(`Step "${title}" wasn't added. Check your connection and try again.`, "problem");
    showSteps([...shownSteps.current, body.data]);
    setNewStep({ ...EMPTY_STEP, bags: [stepFilter] });
    say(`Step "${title}" added.`);
  };

  /** Adds the three example steps, one at a time, and says how many really were added. */
  const addExampleSteps = async () => {
    setAskAboutExampleSteps(false);
    setIsAddingExampleSteps(true);
    let added = 0;
    for (const example of STARTER_ORDER_STEPS) {
      const { ok, body } = await sendSave("POST", "/api/commission-steps", example);
      if (!ok || !body.data) continue;
      added += 1;
      showSteps([...shownSteps.current, body.data]);
    }
    setIsAddingExampleSteps(false);
    const all = STARTER_ORDER_STEPS.length;
    if (added === all) {
      say("Example steps added. Change the options and prices to match what you offer.");
    } else if (added === 0) {
      say("The example steps weren't added. Check your connection and try again.", "problem");
    } else {
      say(`Only ${added} of the ${all} example steps were added. Check your connection, then add the missing ones yourself.`, "problem");
    }
  };

  /** Puts the steps in these places on screen. One that isn't named keeps its own. */
  const showPlaces = (places: Array<{ id: string; order: number }>) => {
    const moved = shownSteps.current.map((step) => ({ ...step, order: placeOf(places.find(({ id }) => id === step.id) || step) }));
    showSteps(moved.sort((a, b) => a.order - b.order));
  };

  /** The two steps trade places: the one that was tapped and the one shown next to it. */
  const moveStep = async (id: string, nextToIt?: OrderStep) => {
    const before = shownSteps.current.map((step) => ({ id: step.id, order: placeOf(step) }));
    const ids = before.map((step) => step.id);
    const from = ids.indexOf(id);
    const to = ids.indexOf(nextToIt?.id);
    if (from < 0 || to < 0) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    const after = ids.map((stepId, order) => ({ id: stepId, order }));
    showPlaces(after);
    const result = await stepPlaces("places", { before, after }, async () =>
      (await sendSave("PUT", "/api/commission-steps/reorder", { stepOrders: after })).ok);
    if (!result.done) return;
    if ('putBack' in result) {
      showPlaces(result.putBack);
      say("The new step order wasn't saved, so the steps are back where they were. Check your connection and try again.", "problem");
      return;
    }
    say("Step order saved.");
  };

  const deleteStep = async (step: OrderStep) => {
    setStepToDelete(null);
    const { ok } = await sendSave("DELETE", `/api/commission-steps/${step.id}`);
    if (!ok) return say(`Step "${step.title}" wasn't deleted. Check your connection and try again.`, "problem");
    showSteps(shownSteps.current.filter(({ id }) => id !== step.id));
    say(`Step "${step.title}" deleted.`);
  };

  /** Saves what was changed in the "Edit" form. When it isn't saved, the form stays open with what was typed. */
  const saveEditedStep = async () => {
    const title = edited.title.trim();
    if (!title) return say("Give the step a name first.", "problem");
    const step = shownStep(edited.id);
    const isChanged = changedBoxes(step ? stepBoxes(step) : edited, edited);
    const changes: Partial<OrderStep> = {
      ...(isChanged("title") && { title }),
      ...(isChanged("description") && { description: edited.description.trim() }),
      ...(isChanged("bags") && { targetBags: edited.bags })
    };
    if (!Object.keys(changes).length || (await changeStep(edited.id, changes, `Step "${title}" saved.`))) setEdited(null);
  };

  const addOption = async (stepId: string) => {
    const name = newOption.name.trim();
    if (!name) return say("Give the option a name first.", "problem");
    const image = newOption.image.trim();
    const why = image && photoLinkProblem(image);
    if (why) return say(why, "problem");
    const option: StepOption = {
      id: newOption.id,
      name,
      surcharge: parseFloat(newOption.surcharge) || 0,
      imageUrl: optimizeCloudinaryUrl(image) || null,
      badge: newOption.badge.trim() || undefined,
      isActive: true
    };
    const others = (shownStep(stepId)?.options || []).filter(({ id }) => id !== option.id);
    // When it isn't saved, the form stays open with what was typed.
    if (await changeStep(stepId, { options: [...others, option] }, `Option "${name}" added.`)) setNewOption(null);
  };

  const deleteOption = (stepId: string, option: StepOption) =>
    changeStep(stepId, { options: shownStep(stepId)?.options.filter(({ id }) => id !== option.id) }, `Option "${option.name}" deleted.`);

  /** A switched-off option still shows to customers, greyed out, with a wait list they can join. */
  const switchOption = (stepId: string, optionId: string) => {
    const options = shownStep(stepId)?.options || [];
    const option = options.find(({ id }) => id === optionId);
    if (!option) return;
    const wasAvailable = option.isActive !== false;
    changeStep(
      stepId,
      { options: options.map((o) => (o.id === optionId ? { ...o, isActive: !wasAvailable } : o)) },
      wasAvailable
        ? `"${option.name}" is now marked not available. Customers see it greyed out and can join its wait list.`
        : `"${option.name}" is now available to customers.`
    );
  };

  /** How many customers are on an option's wait list. */
  const waitingFor = (option: StepOption) => {
    const name = option.name.toLowerCase().trim();
    return waiting.filter((w) => w?.optionId === option.id || w?.optionId === option.name || String(w?.variationName || "").toLowerCase().includes(name)).length;
  };

  // ---------- Saving and closing ----------

  /** The button that is saving. */
  const [saving, setSaving] = useState("");
  /** Set when "Close" was pressed with something that isn't saved. */
  const [isLeaving, setIsLeaving] = useState(false);

  // Typed next to a button that saves or adds it, which wasn't pressed: the tab, what it is, and what to press
  type Left = [tab: string, what: string, press: string];
  const typedOption: Left | null = newOption?.name.trim() && steps?.some((step) => step.id === newOption.stepId)
    ? ["commission_steps", `the option "${newOption.name.trim()}"`, 'Press "Add option", or empty its name.'] : null;
  const editedStep = steps?.find((step) => step.id === edited?.id);
  const changedStep: Left | null = editedStep && changedBoxes(stepBoxes(editedStep), edited)("title", "description", "bags")
    ? ["commission_steps", `your changes to the step "${editedStep.title}"`, 'Press "Save step" or "Cancel".'] : null;
  const notAdded: Left[] = [];
  if (newStyle.name.trim()) notAdded.push(["price_builder", `the style "${newStyle.name.trim()}"`, 'Press "Add style", or empty its name.']);
  if (newAddOn.name.trim()) notAdded.push(["price_builder", `the add-on "${newAddOn.name.trim()}"`, 'Press "Add add-on", or empty its name.']);
  if (newStep.title.trim()) notAdded.push(["commission_steps", `the step "${newStep.title.trim()}"`, 'Press "Add step", or empty its name.']);
  if (typedOption) notAdded.push(typedOption);
  if (changedStep) notAdded.push(changedStep);
  /** Goes to it and says so. */
  const sayNotAdded = ([tab, what, press]: Left) => {
    setActiveTab(tab);
    say(`Not saved yet: ${what}. ${press}`, "problem");
  };

  /** Opens the "Edit" form of a step, or closes it. One that holds changes stays, and says so; so does a typed option below. */
  const toggleEdit = (step: OrderStep) =>
    changedStep ? sayNotAdded(changedStep) : setEdited(edited?.id === step.id ? null : stepBoxes(step));
  const toggleNewOption = (stepId: string) =>
    typedOption ? sayNotAdded(typedOption) : setNewOption(newOption?.stepId === stepId ? null : { ...EMPTY_OPTION, id: `opt_${Date.now()}`, stepId });

  /** Saves what was changed in these parts of the settings, and answers whether it is saved. */
  const save = async (button: string, parts: SettingsPart[], done: string, typed = form): Promise<boolean> => {
    const left = notAdded.find(([tab]) => button === "all" || tab === activeTab);
    if (left) {
      sayNotAdded(left);
      return false;
    }
    setSaving(button);
    const { saved, message, isProblem, stoppedAt } = await saveSettings(parts, inShop, typed, done);
    setSaving("");
    setInShop((now) => ({ ...now, ...saved }));
    setForm((now) => afterSave(now, typed, saved));
    tellShopPages(saved);
    if (stoppedAt) setActiveTab(Object.keys(PARTS_ON).find((tab) => PARTS_ON[tab].includes(stoppedAt)));
    say(message, isProblem ? "problem" : "ok");
    return !isProblem;
  };

  const lost = [...unsaved(inShop, form), ...notAdded.map(([, what]) => what)];
  const asksBeforeClosing = isLeaving && lost.length > 0;
  const leaveButton = useRef<HTMLButtonElement>(null);
  const close = () => {
    if (!lost.length) return onClose();
    setMessage(null);
    setIsLeaving(true);
  };
  /** Somebody who types or presses a button goes on working: they aren't closing the page, and have read what was wrong. */
  const goesOn = () => {
    setIsLeaving(false);
    setMessage((now) => (now?.isProblem ? null : now));
  };
  const footerNote = asksBeforeClosing && !message ? { text: `Not saved yet: ${inWords(lost)}.`, isProblem: true } : message;

  // ---------- First photo ----------

  const photoChoices = firstPhotoChoices(recipes);
  const withPhoto = ({ imageUrl, title, badge }: FirstPhotoChoice) => ({ ...hero, imageUrl, title, badge });

  /** Puts a listed photo in the preview. Nothing is saved yet. */
  const previewPhoto = (choice: FirstPhotoChoice) => {
    setPart("hero", withPhoto(choice));
    say(`"${choice.name}" is in the preview. Press "Save first photo" to use it.`);
  };

  /** Saves a listed photo as the first photo straight away. */
  const takePhoto = async (choice: FirstPhotoChoice) => {
    const typed = { ...form, hero: withPhoto(choice) };
    setForm(typed);
    if (!changedParts(inShop, typed).includes("hero")) return say(`"${choice.name}" is your first photo already.`);
    const done = `First photo saved. Customers now see "${choice.name}" first on the home page.`;
    if (await save("photo", ["hero"], done, typed)) return;
    setForm((now) => (now.hero === typed.hero ? { ...now, hero } : now)); // back to what the boxes said
  };

  // ---------- The shape picked first on this device ----------

  const [shapePickedFirst, setShapePickedFirst] = useState(firstShape);
  const pickShapeFirst = ({ name, label }: { name: string; label: string }) => {
    setShapePickedFirst(name);
    keepOnThisDevice("hc_default_base_bag", name);
    say(`"${label}" is now picked first in the full builder on this device.`);
  };

  // ---------- Backups and the settings file ----------

  const backups = useFromShop<Backup[]>("/api/db/backups", (body) => body.backups);
  const [isBackingUp, setIsBackingUp] = useState(false);

  const backUpNow = async () => {
    setIsBackingUp(true);
    // A backup of the whole shop takes longer than a save. It is asked for once.
    const { ok } = await readReply(fetch("/api/db/backups/create", { method: "POST", signal: AbortSignal.timeout?.(120_000) }));
    if (ok) await backups.read();
    setIsBackingUp(false);
    if (ok) say("Backup saved.");
    else say("The backup wasn't made. Check your connection and try again.", "problem");
  };

  const downloadBackup = async ({ id, createdAt }: Backup) => {
    const reply = await readReply(fetch(`/api/db/backups/${id}/download`, { signal: AbortSignal.timeout?.(120_000) }));
    if (!reply.ok) {
      say(whyNotSent(reply, "That backup couldn't be downloaded. Check your connection and try again."), "problem");
      return backups.read(); // one that is gone leaves the list
    }
    downloadFile(`hook_and_chain_backup_${new Date(createdAt).toLocaleDateString("en-CA")}.json`, JSON.stringify(reply.body, null, 2));
    say("Backup downloaded.");
  };

  const settingsFileInput = useRef<HTMLInputElement>(null);

  const downloadSettingsFile = () => {
    downloadFile(`hook_and_chain_settings_${new Date().toLocaleDateString("en-CA")}.json`, settingsFile(inShop));
    say("Settings file downloaded.");
  };

  const loadSettingsFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const box = e.target;
    const held = readSettingsFile((await box.files?.[0]?.text().catch(() => "")) || "", inShop);
    box.value = ""; // the same file can be picked again
    if (!held) return say('That isn\'t a settings file from this page. Choose a file you downloaded with "Download settings file".', "problem");
    setForm((now) => ({ ...now, ...held }));
    say('Settings file loaded. Press "Save settings" to keep these values.');
  };

  const tabs = [
    { id: "general", label: "Shop basics", icon: <Settings size={16} /> },
    { id: "price_builder", label: "Prices and add-ons", icon: <Layers size={16} /> },
    { id: "hero", label: "First photo", icon: <Eye size={16} /> },
    { id: "story", label: "About page", icon: <Heart size={16} /> },
    { id: "commission_steps", label: "Custom order steps", icon: <Sliders size={16} /> },
    { id: "system", label: "Backups", icon: <HardDrive size={16} /> },
  ];

  return (
    <>
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.15s ease-out forwards;
        }
        @media (max-width: 640px) {
          .hc-modal-container {
            height: 100% !important; max-height: 100% !important; /* what the phone's top and bottom bars leave */
            border-radius: 0 !important;
          }
          .hc-layout-container {
            flex-direction: column !important;
          }
          .hc-sidebar {
            width: 100% !important;
            flex-direction: row !important;
            overflow-x: auto !important;
            white-space: nowrap !important;
            border-right: none !important;
            border-bottom: 1px solid #e7e5e4 !important;
            padding: 0.5rem !important;
            gap: 0.5rem !important;
          }
          .hc-sidebar::-webkit-scrollbar {
            display: none;
          }
        }
      `}</style>
      <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-0 sm:p-4">
        <CloseOnEscape close={close} />
        <div
          data-testid="settings-hub"
          onChangeCapture={goesOn}
          onClickCapture={(e) => {
            const button = (e.target as Element).closest("button");
            if (button && button !== leaveButton.current) goesOn();
          }}
          className="w-full max-w-4xl bg-stone-100 rounded-2xl shadow-2xl overflow-hidden flex flex-col hc-modal-container max-h-full"
        >

          {/* Header */}
          <div className="px-6 py-4 bg-white border-b border-stone-200 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 shrink-0 rounded-xl bg-amber-500/10 text-amber-900 flex items-center justify-center border border-amber-500/20">
                <Settings size={20} className="text-amber-800" />
              </div>
              <div>
                <h2 className="text-lg font-black text-stone-900 tracking-tight">Settings</h2>
                <p className="text-xs text-stone-500 font-medium">Prices, the home page photo, the About page, custom order steps and backups.</p>
              </div>
            </div>
            <CloseButton onClick={close} />
          </div>

          <div className="flex flex-1 overflow-hidden hc-layout-container">
            {/* Sidebar Tabs */}
            <div className="shrink-0 bg-white border-r border-stone-200 flex flex-col p-3 gap-1.5 hc-sidebar w-56">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  data-testid={`settings-tab-${t.id}`}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold transition-colors whitespace-nowrap cursor-pointer text-left ${
                    activeTab === t.id
                      ? "bg-stone-900 text-amber-400 shadow-xs"
                      : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="max-w-3xl mx-auto space-y-6">
                {!isReady && <NotLoaded what="Your settings" isLoading={isLoading} tryAgain={load} />}

                {/* Prices and add-ons */}
                {activeTab === "price_builder" && isReady && (
                  <div className="space-y-6 animate-fadeIn" data-testid="settings-pricing-section">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-black text-stone-900">
                          Prices and add-ons
                        </h3>
                        <p className="text-xs text-stone-500">
                          {prices.followsShop
                            ? "Bag, yarn and option prices come from the Prices page. Set your hours, your fees and anything that is only for quotes here."
                            : "These prices fill in the Quote a price screen. What customers pay in the shop is on the Prices page."}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(saving)}
                        onClick={() => save("prices", ["price-builder"], "Prices and add-ons saved.")}
                        data-testid="save-pricing-settings-btn"
                        className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <Check size={14} />
                        <span>{saving === "prices" ? "Saving…" : "Save prices and add-ons"}</span>
                      </button>
                    </div>

                    {/* Labor Rate ($/hr) & Include Labor Default */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                        <div>
                          <h4 className="text-sm font-black text-stone-900">
                            Your hourly rate
                          </h4>
                          <p className="text-xs text-stone-500">
                            A quote&apos;s labor cost is the hours a bag takes, times this rate.
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                        <div>
                          <label htmlFor="settings-hourly-rate" className="block text-xs font-bold text-stone-700 mb-1">
                            Hourly rate
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 font-bold">$</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={prices.hourlyRate ?? ""}
                              onChange={(e) => setPart("price-builder", { hourlyRate: asNumber(e.target.value) })}
                              placeholder="e.g. 20"
                              id="settings-hourly-rate"
                              data-testid="settings-hourly-rate-input"
                              className="w-full pl-7 pr-12 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm font-bold text-stone-900"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-stone-400">/hr</span>
                          </div>
                          {prices.hourlyRate == null && (
                            <p className="text-[11px] text-stone-500 mt-1">With this box empty, the rate you saved before stays in use.</p>
                          )}
                        </div>
                        <div className="pt-1 sm:pt-4">
                          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={prices.includeLaborInPrice !== false}
                              onChange={(e) => setPart("price-builder", { includeLaborInPrice: e.target.checked })}
                              data-testid="settings-include-labor-toggle"
                              className="w-4 h-4 accent-[#7A5D33] rounded cursor-pointer"
                            />
                            <div>
                              <span className="block text-xs font-bold text-stone-900">
                                Include labor in the price of a new quote
                              </span>
                              <span className="block text-[11px] text-stone-500">
                                You can switch this on or off for each quote.
                              </span>
                            </div>
                          </label>
                        </div>
                      </div>
                    </div>

                    {/* 1. Base Price & Estimated Hours for Each Bag Style */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                        <div>
                          <h4 className="text-sm font-black text-stone-900">
                            Bag styles
                          </h4>
                          <p className="text-xs text-stone-500">
                            The starting price of each style and the hours it takes to make.
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {prices.bagStyles.map((style, i) => (
                          // Two styles can share an id, so a row is known by its place
                          <div
                            key={i}
                            className="flex flex-wrap lg:flex-nowrap items-center gap-2.5 p-2.5 rounded-lg bg-stone-50 border border-stone-200"
                          >
                            {isAlwaysListed(style) ? (
                              <span className="flex-1 min-w-[8rem] px-3 py-1.5 text-sm font-semibold text-stone-900">{style.name}</span>
                            ) : (
                              <input
                                type="text"
                                value={style.name}
                                onChange={(e) => changeStyle(i, { name: e.target.value })}
                                className="flex-1 min-w-[8rem] px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-sm font-semibold text-stone-900"
                                placeholder="Style name"
                                aria-label="Style name"
                              />
                            )}
                            <div className="flex items-center gap-1" title="Starting price">
                              <span className="text-xs text-stone-500">$</span>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={style.basePrice ?? ""}
                                disabled={followsShop(style)}
                                title={followsShop(style) ? FROM_PRICES_PAGE : undefined}
                                onChange={(e) => changeStyle(i, { basePrice: asNumber(e.target.value) })}
                                placeholder="Price"
                                aria-label={`Starting price of the ${style.name}`}
                                data-testid={`style-price-${style.id}`}
                                className="w-24 px-2.5 py-1.5 bg-white disabled:bg-stone-100 disabled:text-stone-600 border border-stone-200 rounded-lg text-sm font-bold text-stone-900"
                              />
                            </div>
                            <div className="flex items-center gap-1" title="Hours to make">
                              <input
                                type="number"
                                step="0.25"
                                min="0"
                                value={style.estimatedHours ?? ""}
                                onChange={(e) => changeStyle(i, { estimatedHours: asNumber(e.target.value) })}
                                placeholder="Hours"
                                aria-label={`Hours to make the ${style.name}`}
                                data-testid={`style-hours-${style.id}`}
                                className="w-20 px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-sm text-stone-900"
                              />
                              <span className="text-[11px] text-stone-500">hrs</span>
                            </div>
                            {isAlwaysListed(style) ? (
                              <span className="hidden sm:block w-[31px] shrink-0" aria-hidden="true" />
                            ) : (
                              <button
                                type="button"
                                onClick={() => setPart("price-builder", { bagStyles: prices.bagStyles.filter((_, at) => at !== i) })}
                                className="p-2 text-stone-400 hover:text-red-600 rounded-lg"
                                title="Remove style"
                                aria-label={`Remove the style ${style.name}`}
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Add New Bag Style */}
                      <div className="pt-2 border-t border-stone-100 flex flex-wrap lg:flex-nowrap items-center gap-2">
                        <input
                          type="text"
                          value={newStyle.name}
                          onChange={(e) => setNewStyle({ ...newStyle, name: e.target.value })}
                          placeholder="New style name, such as Mini Tote"
                          data-testid="new-bag-style-name"
                          className="flex-1 min-w-[8rem] sm:basis-full lg:basis-0 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={newStyle.price}
                          onChange={(e) => setNewStyle({ ...newStyle, price: e.target.value })}
                          placeholder="Starting price"
                          data-testid="new-bag-style-price"
                          className="w-28 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                        />
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          value={newStyle.hours}
                          onChange={(e) => setNewStyle({ ...newStyle, hours: e.target.value })}
                          placeholder="Hours"
                          data-testid="new-bag-style-hours"
                          className="w-24 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                        />
                        <button
                          type="button"
                          onClick={addStyle}
                          data-testid="add-bag-style-btn"
                          className="px-3.5 py-2 rounded-lg bg-stone-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Plus size={14} />
                          <span>Add style</span>
                        </button>
                      </div>
                    </div>

                    {/* 2. Editable Add-Ons List & Estimated Hours */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="border-b border-stone-100 pb-3">
                        <h4 className="text-sm font-black text-stone-900">
                          Add-ons
                        </h4>
                        <p className="text-xs text-stone-500">
                          Each add-on has a name, a price (dollars, or a percentage of the bag&apos;s starting price) and the extra hours it takes. Leave the price blank if you haven&apos;t set one.
                        </p>
                      </div>

                      <div className="space-y-2.5">
                        {prices.addOns.map((addOn, i) => (
                          <div
                            key={i}
                            className="flex flex-wrap lg:flex-nowrap items-center gap-2.5 p-2.5 rounded-lg bg-stone-50 border border-stone-200"
                          >
                            <input
                              type="text"
                              value={addOn.name}
                              disabled={followsShop(addOn)}
                              onChange={(e) => changeAddOn(i, { name: e.target.value })}
                              className="flex-1 min-w-[8rem] sm:basis-full lg:basis-0 px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-sm font-medium text-stone-900"
                              placeholder="Add-on name"
                              aria-label="Add-on name"
                            />
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={addOn.price ?? ""}
                              disabled={followsShop(addOn)}
                              title={followsShop(addOn) ? FROM_PRICES_PAGE : undefined}
                              onChange={(e) => changeAddOn(i, { price: asNumber(e.target.value) })}
                              placeholder="Price"
                              aria-label={`Price of ${addOn.name}`}
                              data-testid={`addon-price-${addOn.id}`}
                              className="w-24 px-2.5 py-1.5 bg-white disabled:bg-stone-100 disabled:text-stone-600 border border-stone-200 rounded-lg text-sm font-bold text-stone-900"
                            />
                            <select
                              value={addOn.type}
                              disabled={followsShop(addOn)}
                              onChange={(e) => changeAddOn(i, { type: e.target.value as PriceBuilderAddOn["type"] })}
                              aria-label={`How ${addOn.name} is priced`}
                              data-testid={`addon-type-${addOn.id}`}
                              className="px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-semibold text-stone-700"
                            >
                              <option value="flat">Dollars</option>
                              <option value="percent">% of bag price</option>
                            </select>
                            <div className="flex items-center gap-1" title="Extra hours">
                              <input
                                type="number"
                                step="0.25"
                                min="0"
                                value={addOn.estimatedHours ?? ""}
                                onChange={(e) => changeAddOn(i, { estimatedHours: asNumber(e.target.value) })}
                                placeholder="Hours"
                                aria-label={`Extra hours for ${addOn.name}`}
                                data-testid={`addon-hours-${addOn.id}`}
                                className="w-18 px-2 py-1.5 bg-white border border-stone-200 rounded-lg text-xs text-stone-900"
                              />
                              <span className="text-[11px] text-stone-500">hrs</span>
                            </div>
                            {!followsShop(addOn) && (
                            <button
                              type="button"
                              onClick={() => setPart("price-builder", { addOns: prices.addOns.filter((_, at) => at !== i) })}
                              className="p-2 text-stone-400 hover:text-red-600 rounded-lg"
                              title="Remove add-on"
                              aria-label={`Remove the add-on ${addOn.name}`}
                            >
                              <Trash2 size={15} />
                            </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Add New Add-On */}
                      <div className="pt-2 border-t border-stone-100 flex flex-wrap lg:flex-nowrap items-center gap-2">
                        <input
                          type="text"
                          value={newAddOn.name}
                          onChange={(e) => setNewAddOn({ ...newAddOn, name: e.target.value })}
                          placeholder="New add-on name, such as tassel charm"
                          data-testid="new-addon-name"
                          className="flex-1 min-w-[8rem] sm:basis-full lg:basis-0 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={newAddOn.price}
                          onChange={(e) => setNewAddOn({ ...newAddOn, price: e.target.value })}
                          placeholder="Price"
                          data-testid="new-addon-price"
                          className="w-28 px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                        />
                        <select
                          value={newAddOn.type}
                          onChange={(e) => setNewAddOn({ ...newAddOn, type: e.target.value as PriceBuilderAddOn["type"] })}
                          aria-label="How the new add-on is priced"
                          className="px-2.5 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-semibold"
                        >
                          <option value="flat">Dollars</option>
                          <option value="percent">% of bag price</option>
                        </select>
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          value={newAddOn.hours}
                          onChange={(e) => setNewAddOn({ ...newAddOn, hours: e.target.value })}
                          placeholder="Hours"
                          data-testid="new-addon-hours"
                          className="w-20 px-2.5 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
                        />
                        <button
                          type="button"
                          onClick={addAddOn}
                          data-testid="add-addon-btn"
                          className="px-3.5 py-2 rounded-lg bg-stone-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Plus size={14} />
                          <span>Add add-on</span>
                        </button>
                      </div>
                    </div>

                    {/* 3. Optional Rush Fee & Custom-Design Fee */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="border-b border-stone-100 pb-3">
                        <h4 className="text-sm font-black text-stone-900">
                          Extra fees
                        </h4>
                        <p className="text-xs text-stone-500">
                          A rush fee and a custom design fee you can add to a quote. Leave one blank if you don&apos;t charge it.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="settings-rush-fee" className="block text-xs font-bold text-stone-700 mb-1">
                            Rush fee
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            id="settings-rush-fee"
                            value={prices.rushFee ?? ""}
                            onChange={(e) => setPart("price-builder", { rushFee: asNumber(e.target.value) })}
                            placeholder="Not set"
                            data-testid="settings-rush-fee-input"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm"
                          />
                        </div>
                        <div>
                          <label htmlFor="settings-custom-design-fee" className="block text-xs font-bold text-stone-700 mb-1">
                            Custom design fee
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            id="settings-custom-design-fee"
                            value={prices.customDesignFee ?? ""}
                            onChange={(e) => setPart("price-builder", { customDesignFee: asNumber(e.target.value) })}
                            placeholder="Not set"
                            data-testid="settings-custom-design-fee-input"
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Shop basics */}
                {activeTab === "general" && isReady && (
                  <div className="space-y-6 animate-fadeIn">
                    <h3 className="text-lg font-black text-stone-900">Shop basics</h3>

                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs">
                      <label htmlFor="settings-deposit-percent" className="block text-sm font-bold text-stone-900">
                        Deposit on custom orders
                      </label>
                      <p className="text-xs text-stone-500 mt-0.5 mb-3">
                        The share of the price a customer pays up front when they place a custom order. Use a number from 1 to 100.
                      </p>
                      <div className="relative w-32">
                        <input
                          id="settings-deposit-percent"
                          data-testid="settings-deposit-percent"
                          type="number"
                          min="1"
                          max="100"
                          value={general.depositPercent}
                          onChange={(e) => setPart("general", { depositPercent: e.target.value })}
                          className="w-full py-2 pl-3 pr-8 bg-stone-50 border border-stone-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 font-bold">%</span>
                      </div>
                    </div>

                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center gap-2 pb-3 border-b border-stone-100">
                        <div className="w-7 h-7 shrink-0 rounded-lg bg-[#7A5D33]/10 text-[#7A5D33] flex items-center justify-center">
                          <Share2 size={15} />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-stone-900">Social links</h4>
                          <p className="text-xs text-stone-500">Customers see these at the bottom of every page and on the Contact page.</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        {SOCIAL_BOXES.map(({ name, label, example, note }) => (
                          <div key={name}>
                            <label htmlFor={`settings-social-${name}`} className="block font-bold text-stone-700 mb-1">
                              {label}
                            </label>
                            <input
                              id={`settings-social-${name}`}
                              type="text"
                              value={socials[name]}
                              onChange={(e) => setPart("socials", { [name]: e.target.value })}
                              placeholder={example}
                              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                            />
                            {note && <p className="text-[11px] text-stone-500 mt-1">{note}</p>}
                          </div>
                        ))}
                      </div>

                      {socials.instagram.trim() && (
                        <div className="pt-2 flex items-center justify-between text-[11px] text-stone-600 bg-[#FAF8F5] p-2.5 rounded-lg border border-stone-200">
                          <span className="truncate">
                            Your Instagram link: <strong className="text-stone-900">{normalizeInstagramUrl(socials.instagram)}</strong>
                          </span>
                          <a
                            href={normalizeInstagramUrl(socials.instagram)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#7A5D33] hover:underline font-bold shrink-0 ml-2"
                          >
                            Open it
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-3">
                      <div>
                        <h4 className="text-sm font-bold text-stone-900">Shape picked first in the full builder</h4>
                        <p className="text-xs text-stone-500 mt-0.5">
                          When you add a bag with the full builder, this shape is picked already and listed first. This is remembered on this device only, and changes as soon as you tap a shape.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        {BUILDER_SHAPES.map((shape) => {
                          const isSelected = shapePickedFirst === shape.name;
                          return (
                            <button
                              type="button"
                              key={shape.name}
                              data-testid={`shape-first-${shape.name}`}
                              aria-pressed={isSelected}
                              onClick={() => pickShapeFirst(shape)}
                              className={`p-3.5 rounded-xl border transition-all cursor-pointer text-left flex items-center justify-between gap-2 ${
                                isSelected
                                  ? "border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20 shadow-xs"
                                  : "border-stone-200 hover:border-amber-300 bg-stone-50/60"
                              }`}
                            >
                              <span className="min-w-0">
                                <span className="block font-black text-stone-900 text-sm">{shape.label}</span>
                                <span className="block text-[11px] text-stone-500 leading-tight mt-0.5">{shape.desc}</span>
                              </span>
                              {isSelected && (
                                <span className="flex items-center gap-1 text-[11px] font-bold text-amber-900 shrink-0">
                                  <CheckCircle2 size={14} className="text-amber-600" />
                                  Picked first
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* First photo */}
                {activeTab === "hero" && isReady && (
                  <div className="space-y-6 animate-fadeIn">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-200">
                      <div>
                        <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
                          <Eye size={20} className="text-[#7A5D33]" />
                          <span>First photo</span>
                        </h3>
                        <p className="text-xs text-stone-500 mt-0.5">
                          The photo customers see first on the home page. Pick one below, or paste a link to another photo.
                        </p>
                      </div>
                    </div>

                    {/* Live Preview & Active Configuration Card */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

                      {/* Left: Exact Visual Patron Preview */}
                      <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-stone-700">
                            How it looks on the home page
                          </span>
                        </div>

                        <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-stone-100 border border-stone-200/80 shadow-inner group">
                          <img
                            key={hero.imageUrl}
                            src={photoAtWidth(hero.imageUrl, 800)}
                            alt={hero.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                            onError={(e) => {
                              const img = e.currentTarget as HTMLImageElement;
                              if (!img.dataset.fallback) {
                                img.dataset.fallback = 'true';
                                img.src = hero.fallbackImage;
                              }
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/75 via-transparent to-transparent pointer-events-none" />
                          <div data-customer-preview className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white drop-shadow-md">
                            <span className="font-serif italic text-sm sm:text-base font-light truncate max-w-[65%]">
                              {hero.title.trim() || BLANK_CAPTION}
                            </span>
                            <span className="text-[10px] bg-black/50 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/30 font-semibold shrink-0">
                              {hero.badge.trim() || BLANK_BADGE}
                            </span>
                          </div>
                        </div>

                        <p className="text-[11px] text-stone-500">
                          This preview changes as you type. Customers see the change once you save.
                        </p>
                      </div>

                      {/* Right: Custom Photo & Metadata Inputs */}
                      <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-5 shadow-xs space-y-4">
                        <h4 className="text-sm font-bold text-stone-900 border-b border-stone-100 pb-2">
                          Photo and caption
                        </h4>

                        <div>
                          <label htmlFor="settings-first-photo-link" className="block text-xs font-bold text-stone-700 mb-1">
                            Photo link
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              id="settings-first-photo-link"
                              data-testid="first-photo-link"
                              value={hero.imageUrl}
                              onChange={(e) => setPart("hero", { imageUrl: e.target.value })}
                              placeholder="https://res.cloudinary.com/..."
                              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                            />
                          </div>
                          <p className="text-[11px] text-stone-500 mt-1">
                            Paste a link to the photo. It should start with https://.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="settings-first-photo-caption" className="block text-xs font-bold text-stone-700 mb-1">
                              Caption
                            </label>
                            <input
                              type="text"
                              id="settings-first-photo-caption"
                              value={hero.title}
                              onChange={(e) => setPart("hero", { title: e.target.value })}
                              placeholder="e.g. Sam Clutch in Natural Linen"
                              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs font-medium text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                            />
                            <p className="text-[11px] text-stone-500 mt-1">Shown over the photo. Left blank, customers see <span data-customer-preview>&ldquo;{BLANK_CAPTION}&rdquo;</span>.</p>
                          </div>

                          <div>
                            <label htmlFor="settings-first-photo-label" className="block text-xs font-bold text-stone-700 mb-1">
                              Small label
                            </label>
                            <input
                              type="text"
                              id="settings-first-photo-label"
                              value={hero.badge}
                              onChange={(e) => setPart("hero", { badge: e.target.value })}
                              placeholder="e.g. Customer favorite"
                              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                            />
                            <p className="text-[11px] text-stone-500 mt-1">Shown beside the caption. Left blank, customers see <span data-customer-preview>&ldquo;{BLANK_BADGE}&rdquo;</span>.</p>
                          </div>
                        </div>

                        <div>
                          <label htmlFor="settings-first-photo-backup" className="block text-xs font-bold text-stone-700 mb-1">
                            Backup photo
                          </label>
                          <input
                            type="text"
                            id="settings-first-photo-backup"
                            value={hero.fallbackImage}
                            onChange={(e) => setPart("hero", { fallbackImage: e.target.value })}
                            placeholder={DEFAULT_SAM_CLUTCH_IMAGE}
                            className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7A5D33]"
                          />
                          <p className="text-[11px] text-stone-500 mt-1">Shown if the first photo can&apos;t load.</p>
                        </div>

                        <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                          <button
                            type="button"
                            onClick={() => save("hero", ["hero"], "First photo saved. Customers see it first on the home page.")}
                            data-testid="settings-save-first-photo"
                            disabled={Boolean(saving)}
                            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#1C1917] hover:bg-[#7A5D33] text-white font-bold text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                          >
                            {saving === "hero" ? (
                              <>
                                <RefreshCw size={14} className="animate-spin" />
                                <span>Saving…</span>
                              </>
                            ) : (
                              <>
                                <Check size={14} />
                                <span>Save first photo</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                    </div>

                    {/* Photos to pick from */}
                    <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-stone-100">
                        <div>
                          <h4 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                            <span>Pick a photo</span>
                          </h4>
                          <p className="text-xs text-stone-500">
                            &ldquo;Preview&rdquo; shows a photo above without saving it. &ldquo;Use this photo&rdquo; saves it as the first photo straight away.
                          </p>
                        </div>
                        <span className="text-[11px] text-stone-500">
                          {photoChoices.length} photos
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 pt-1">
                        {photoChoices.map((choice) => {
                          const isCurrentlySelected = hero.imageUrl === choice.imageUrl;
                          return (
                            <div
                              key={choice.id}
                              className={`rounded-xl border transition-all p-3 flex flex-col justify-between gap-2.5 relative group ${
                                isCurrentlySelected
                                  ? "border-[#7A5D33] bg-[#7A5D33]/5 ring-2 ring-[#7A5D33]/20 shadow-xs"
                                  : "border-stone-200 hover:border-stone-400 bg-stone-50/50 hover:bg-white"
                              }`}
                            >
                              <div className="relative aspect-[4/3] rounded-lg overflow-hidden border border-stone-200 bg-stone-100">
                                <img
                                  src={photoAtWidth(choice.imageUrl, 400)}
                                  alt={choice.name}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                  onError={(e) => { (e.currentTarget as HTMLImageElement).src = DEFAULT_SAM_CLUTCH_IMAGE; }}
                                />
                                {isCurrentlySelected && (
                                  <div className="absolute top-2 right-2 bg-[#7A5D33] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs flex items-center gap-1">
                                    <Check size={11} />
                                    <span>In the preview</span>
                                  </div>
                                )}
                              </div>

                              <div className="min-w-0">
                                <h5 className="font-bold text-xs text-stone-900 leading-snug">
                                  {choice.name}
                                </h5>
                                {choice.fromStyle && (
                                  <p className="text-[11px] text-stone-500 truncate mt-0.5">
                                    From your custom order styles
                                  </p>
                                )}
                              </div>

                              <div className="pt-2 border-t border-stone-100 flex items-center gap-2">
                                <button
                                  type="button"
                                  data-testid={`first-photo-preview-${choice.id}`}
                                  onClick={() => previewPhoto(choice)}
                                  aria-pressed={isCurrentlySelected}
                                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center min-h-[36px] ${
                                    isCurrentlySelected
                                      ? "bg-[#7A5D33] text-white"
                                      : "bg-white hover:bg-stone-100 text-stone-800 border border-stone-200"
                                  }`}
                                >
                                  Preview
                                </button>
                                <button
                                  type="button"
                                  data-testid={`first-photo-use-${choice.id}`}
                                  disabled={Boolean(saving)}
                                  onClick={() => takePhoto(choice)}
                                  className="py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer bg-stone-900 hover:bg-[#7A5D33] text-white whitespace-nowrap min-h-[36px] disabled:opacity-50"
                                >
                                  Use this photo
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                  </div>
                )}

                {/* About page */}
                {activeTab === "story" && isReady && (
                  <div className="space-y-8 animate-fadeIn">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-stone-200">
                      <div>
                        <h3 className="text-lg font-black text-stone-900 flex items-center gap-2">
                          <Heart size={20} className="text-[#7A5D33]" />
                          <span>About page</span>
                        </h3>
                        <p className="text-xs text-stone-500 mt-0.5">
                          The photo of the maker and the customer quotes shown on the About page.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => save("story", ["story"], "About page saved.")}
                        data-testid="settings-save-story"
                        disabled={Boolean(saving)}
                        className="px-4 py-2 bg-[#7A5D33] hover:bg-[#006666] text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer disabled:opacity-50"
                      >
                        <Check size={14} />
                        <span>{saving === "story" ? "Saving…" : "Save About page"}</span>
                      </button>
                    </div>

                    {/* Photo of the maker */}
                    <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-2xs space-y-4">
                      <div className="flex items-center gap-2">
                        <Camera size={16} className="text-[#7A5D33]" />
                        <h4 className="text-sm font-black text-stone-900">
                          Photo of the maker
                        </h4>
                      </div>
                      <p className="text-xs text-stone-600 leading-relaxed">
                        Shown beside your story on the About page. Paste a link to the photo.
                      </p>

                      <div className="flex flex-col sm:flex-row gap-4 items-start">
                        <div className="w-28 h-36 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0 relative shadow-inner">
                          <img
                            key={story.makerPhotoUrl}
                            src={photoAtWidth(story.makerPhotoUrl || ABOUT_PAGE_PHOTO, 800)}
                            alt="Preview of the maker photo"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (!img.dataset.fallback) {
                                img.dataset.fallback = 'true';
                                img.src = DEFAULT_SAM_CLUTCH_IMAGE;
                              }
                            }}
                          />
                        </div>

                        <div className="flex-1 space-y-3 w-full">
                          <div>
                            <label htmlFor="settings-maker-photo-link" className="block text-xs font-bold text-stone-700 mb-1">
                              Photo link
                            </label>
                            <input
                              id="settings-maker-photo-link"
                              type="url"
                              value={story.makerPhotoUrl}
                              onChange={(e) => setPart("story", { makerPhotoUrl: e.target.value })}
                              placeholder="https://res.cloudinary.com/..."
                              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg bg-white focus:outline-none focus:border-[#7A5D33]"
                            />
                            <p className="text-[11px] text-stone-500 mt-1">With this box empty, the About page shows the leopard Chelsea.</p>
                          </div>

                          <div className="flex flex-wrap gap-2 pt-1">
                            <span className="text-[11px] font-bold text-stone-500 self-center">Or use a bag photo:</span>
                            {firstPhotoChoices([]).map((choice) => (
                              <button
                                key={choice.id}
                                type="button"
                                onClick={() => setPart("story", { makerPhotoUrl: choice.imageUrl })}
                                className="px-2.5 py-1 text-[11px] bg-stone-100 hover:bg-stone-200 text-stone-800 rounded border border-stone-200 transition-colors font-medium cursor-pointer"
                              >
                                {choice.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Customer quotes */}
                    <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-2xs space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Quote size={16} className="text-[#7A5D33]" />
                          <h4 className="text-sm font-black text-stone-900">
                            Customer quotes
                          </h4>
                        </div>
                        <button
                          type="button"
                          data-testid="add-quote"
                          onClick={() => setPart("story", { testimonials: [...story.testimonials, { id: `t_${Date.now()}`, name: "", quote: "", photoUrl: "" }] })}
                          className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-amber-400 rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                        >
                          <Plus size={14} />
                          <span>Add a quote</span>
                        </button>
                      </div>

                      <div className="p-3 bg-amber-50/70 border border-amber-200/60 rounded-xl text-xs text-amber-950 flex items-start gap-2">
                        <Info size={15} className="text-amber-700 shrink-0 mt-0.5" />
                        <span>
                          Quotes show near the bottom of the About page. With no quotes here, that part of the page is hidden. These are separate from the reviews customers send in, which are on the Reviews screen.
                        </span>
                      </div>

                      {story.testimonials.length === 0 ? (
                        <div className="py-8 text-center border-2 border-dashed border-stone-200 rounded-xl space-y-2">
                          <p className="text-xs text-stone-500 font-medium">No quotes yet.</p>
                          <p className="text-[11px] text-stone-500">Use &ldquo;Add a quote&rdquo; to add the first one.</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {story.testimonials.map((t, idx) => (
                            <div
                              key={t.id || idx}
                              className="p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3 relative group"
                            >
                              <div className="flex items-center justify-between border-b border-stone-200/80 pb-2">
                                <span className="text-xs font-bold text-stone-700">
                                  Quote {idx + 1}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setPart("story", { testimonials: story.testimonials.filter((_, i) => i !== idx) })}
                                  className="text-stone-400 hover:text-red-600 transition-colors p-1 rounded hover:bg-white cursor-pointer"
                                  title="Remove this quote"
                                  aria-label={`Remove quote ${idx + 1}`}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                                    Customer&apos;s name or initials
                                  </label>
                                  <input
                                    type="text"
                                    value={t.name}
                                    onChange={(e) => changeQuote(idx, { name: e.target.value })}
                                    placeholder="e.g. Samantha M., Dallas TX"
                                    className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded bg-white focus:outline-none focus:border-[#7A5D33]"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-bold text-stone-700 mb-1">
                                    Photo link (optional)
                                  </label>
                                  <input
                                    type="url"
                                    value={t.photoUrl || ''}
                                    onChange={(e) => changeQuote(idx, { photoUrl: e.target.value })}
                                    placeholder="https://..."
                                    className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded bg-white focus:outline-none focus:border-[#7A5D33]"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-[11px] font-bold text-stone-700 mb-1">
                                  What they said
                                </label>
                                <textarea
                                  rows={2}
                                  value={t.quote}
                                  onChange={(e) => changeQuote(idx, { quote: e.target.value })}
                                  placeholder="e.g. I carry it everywhere. The stitching is beautiful."
                                  className="w-full px-3 py-1.5 text-xs border border-stone-300 rounded bg-white focus:outline-none focus:border-[#7A5D33] resize-y"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Custom order steps */}
                {activeTab === "commission_steps" && (
                  <div className="space-y-6 animate-fadeIn">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-black text-stone-900">Custom order steps</h3>
                        <p className="text-xs text-stone-500 mt-0.5">
                          What a customer is asked when they order a custom bag, in this order. Each step has options to pick from, and an option can add to the price. To change what one adds, open the Prices page.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {steps?.length === 0 && (
                          <button
                            type="button"
                            data-testid="add-example-steps"
                            disabled={isAddingExampleSteps}
                            onClick={() => setAskAboutExampleSteps(true)}
                            className="px-3 py-1.5 bg-amber-100 text-amber-900 rounded-lg text-xs font-bold hover:bg-amber-200 transition-colors cursor-pointer disabled:opacity-50 min-h-[36px]"
                          >
                            {isAddingExampleSteps ? "Adding…" : "Add example steps"}
                          </button>
                        )}
                      </div>
                    </div>

                    {steps ? (
                    <>
                    {/* Show the steps for one bag */}
                    <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-black text-stone-900">
                            Show the steps for
                          </span>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            Pick a bag to see only the steps its customers are asked.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[{ id: "all", name: "All bags" }, ...bagChoices].map(({ id, name }) => (
                          <button
                            key={id}
                            type="button"
                            data-testid={`step-filter-${id}`}
                            aria-pressed={stepFilter === id}
                            onClick={() => {
                              setStepFilter(id);
                              setNewStep({ ...newStep, bags: [id] });
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              stepFilter === id
                                ? "bg-stone-900 text-white shadow-xs"
                                : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
                            }`}
                          >
                            {name}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Add a step */}
                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 shrink-0 rounded-lg bg-stone-900 text-white flex items-center justify-center font-bold text-xs">
                          +
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-stone-900">Add a step</h4>
                          <p className="text-xs text-stone-500">For example: bottom style, handle or lining.</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="settings-new-step-name" className="block text-[11px] font-bold text-stone-700 mb-1">Step name</label>
                          <input
                            type="text"
                            id="settings-new-step-name"
                            data-testid="step-title-input"
                            value={newStep.title}
                            onChange={(e) => setNewStep({ ...newStep, title: e.target.value })}
                            placeholder="e.g. Bottom style"
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-sm font-bold text-stone-800 outline-none focus:border-stone-400"
                          />
                        </div>
                        <div>
                          <label htmlFor="settings-new-step-picks" className="block text-[11px] font-bold text-stone-700 mb-1">How many options can a customer pick?</label>
                          <select
                            id="settings-new-step-picks"
                            value={newStep.selectionType}
                            onChange={(e) => setNewStep({ ...newStep, selectionType: e.target.value as OrderStep["selectionType"] })}
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-sm font-bold text-stone-800 outline-none focus:border-stone-400 cursor-pointer"
                          >
                            <option value="single">One</option>
                            <option value="multi">More than one</option>
                          </select>
                        </div>
                      </div>

                      <BagPicker bags={bagChoices} picked={newStep.bags} onPick={(bags) => setNewStep({ ...newStep, bags })} />

                      <div>
                        <label htmlFor="settings-new-step-note" className="block text-[11px] font-bold text-stone-700 mb-1">Note for the customer (optional)</label>
                        <input
                          type="text"
                          id="settings-new-step-note"
                          value={newStep.description}
                          onChange={(e) => setNewStep({ ...newStep, description: e.target.value })}
                          placeholder="e.g. Pick the shape of the base"
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs text-stone-700 outline-none focus:border-stone-400"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-stone-700">
                          <input
                            type="checkbox"
                            checked={newStep.isRequired}
                            onChange={(e) => setNewStep({ ...newStep, isRequired: e.target.checked })}
                            className="rounded border-stone-300 text-stone-900 focus:ring-stone-500 w-4 h-4"
                          />
                          <span>The customer must answer this step</span>
                        </label>

                        <button
                          type="button"
                          data-testid="step-add"
                          disabled={isAddingStep}
                          onClick={addStep}
                          className="px-4 py-2 bg-stone-900 text-white rounded-xl text-xs font-bold hover:bg-stone-800 transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Plus size={14} />
                          <span>{isAddingStep ? "Adding…" : "Add step"}</span>
                        </button>
                      </div>
                    </div>

                    {/* Step List */}
                    <div className="space-y-4">
                      {(() => {
                        const filteredSteps = steps.filter((step) => {
                          const bags = stepBags(step);
                          const hasOpenForm = [edited?.id, newOption?.stepId].includes(step.id);
                          return hasOpenForm || stepFilter === "all" || bags.includes("all") || bags.includes(stepFilter);
                        });

                        if (filteredSteps.length === 0) {
                          return (
                            <div className="text-center py-10 bg-stone-50 border border-dashed border-stone-300 rounded-xl p-6">
                              <Sliders className="mx-auto text-stone-400 mb-2" size={28} />
                              <div className="font-bold text-stone-800 text-sm">
                                {stepFilter === "all" ? "No steps yet" : `No steps for "${bagName(stepFilter)}"`}
                              </div>
                              <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1 mb-4">
                                {stepFilter === "all"
                                  ? 'Add your first step above, or use "Add example steps" to start from three examples you can change.'
                                  : 'Add a step above and pick this bag for it, or choose "All bags" to see every step.'}
                              </p>
                            </div>
                          );
                        }

                        return filteredSteps.map((stepItem, stepIdx) => (
                          <div
                            key={stepItem.id}
                            data-testid={`step-row-${stepItem.id}`}
                            className="bg-white border border-stone-200 rounded-xl overflow-hidden shadow-xs"
                          >
                            {/* Step Header */}
                            <div className="p-4 bg-stone-50/80 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex items-start sm:items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-stone-900 text-white flex items-center justify-center text-xs font-black shrink-0">
                                  {stepIdx + 1}
                                </div>
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-black text-stone-900 text-sm">{stepItem.title}</span>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {stepBags(stepItem).includes("all") ? (
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200">
                                          All bags
                                        </span>
                                      ) : (
                                        stepBags(stepItem).map((bag) => (
                                          <span key={bag} className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
                                            {bagName(bag)}
                                          </span>
                                        ))
                                      )}
                                    </div>
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                      stepItem.selectionType === 'multi'
                                        ? 'bg-purple-100 text-purple-800'
                                        : 'bg-blue-100 text-blue-800'
                                    }`}>
                                      {stepItem.selectionType === 'multi' ? 'Pick several' : 'Pick one'}
                                    </span>
                                    {stepItem.isRequired ? (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                                        Required
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-200 text-stone-600">
                                        Optional
                                      </span>
                                    )}
                                  </div>
                                  {stepItem.description && (
                                    <p className="text-xs text-stone-500 mt-0.5">{stepItem.description}</p>
                                  )}
                                </div>
                              </div>

                              {/* Order & Action Controls */}
                              <div className="flex items-center gap-1.5 self-end sm:self-center">
                                <button
                                  type="button"
                                  data-testid={`step-up-${stepItem.id}`}
                                  onClick={() => moveStep(stepItem.id, filteredSteps[stepIdx - 1])}
                                  disabled={stepIdx === 0}
                                  title="Move up"
                                  aria-label={`Move the step ${stepItem.title} up`}
                                  className={`p-1.5 rounded-lg border text-xs ${
                                    stepIdx === 0
                                      ? "text-stone-300 border-stone-200 cursor-not-allowed"
                                      : "text-stone-700 border-stone-200 hover:bg-stone-100 cursor-pointer"
                                  }`}
                                >
                                  <ArrowUp size={14} />
                                </button>
                                <button
                                  type="button"
                                  data-testid={`step-down-${stepItem.id}`}
                                  onClick={() => moveStep(stepItem.id, filteredSteps[stepIdx + 1])}
                                  disabled={stepIdx === filteredSteps.length - 1}
                                  title="Move down"
                                  aria-label={`Move the step ${stepItem.title} down`}
                                  className={`p-1.5 rounded-lg border text-xs ${
                                    stepIdx === filteredSteps.length - 1
                                      ? "text-stone-300 border-stone-200 cursor-not-allowed"
                                      : "text-stone-700 border-stone-200 hover:bg-stone-100 cursor-pointer"
                                  }`}
                                >
                                  <ArrowDown size={14} />
                                </button>
                                <button
                                  type="button"
                                  data-testid={`step-edit-${stepItem.id}`}
                                  onClick={() => toggleEdit(stepItem)}
                                  className="px-2.5 py-1.5 rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-100 text-xs font-bold cursor-pointer"
                                >
                                  {edited?.id === stepItem.id ? "Close" : "Edit"}
                                </button>
                                <button
                                  type="button"
                                  data-testid={`step-delete-${stepItem.id}`}
                                  onClick={() => setStepToDelete(stepItem)}
                                  title="Delete step"
                                  aria-label={`Delete the step ${stepItem.title}`}
                                  className="p-1.5 rounded-lg border border-stone-200 text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>

                            {/* Inline Edit Form for Step Title & Desc & Target Bag */}
                            {edited?.id === stepItem.id && (
                              <div data-testid="step-edit-form" className="p-4 bg-amber-50/40 border-b border-stone-200 space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-[11px] font-bold text-stone-600 mb-1">Step name</label>
                                    <input
                                      type="text"
                                      value={edited.title}
                                      onChange={(e) => setEdited({ ...edited, title: e.target.value })}
                                      placeholder="Step name"
                                      aria-label="Step name"
                                      className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs font-bold text-stone-900"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-bold text-stone-600 mb-1">Note for the customer</label>
                                    <input
                                      type="text"
                                      value={edited.description}
                                      onChange={(e) => setEdited({ ...edited, description: e.target.value })}
                                      placeholder="Note for the customer"
                                      aria-label="Note for the customer"
                                      className="w-full bg-white border border-stone-300 rounded-lg px-3 py-1.5 text-xs text-stone-700"
                                    />
                                  </div>
                                </div>
                                <BagPicker bags={bagChoices} picked={edited.bags} onPick={(bags) => setEdited({ ...edited, bags })} />
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEdited(null)}
                                    className="px-3 py-1 text-xs text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    data-testid="step-save"
                                    onClick={saveEditedStep}
                                    className="px-3 py-1 text-xs font-bold bg-stone-900 text-white rounded-lg hover:bg-stone-800 cursor-pointer"
                                  >
                                    Save step
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Step Options Table / List */}
                            <div className="p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-stone-600">
                                  Options ({stepItem.options?.length || 0})
                                </span>
                                <button
                                  type="button"
                                  data-testid={`option-add-${stepItem.id}`}
                                  onClick={() => toggleNewOption(stepItem.id)}
                                  className="text-xs font-bold text-stone-900 hover:text-amber-800 flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus size={13} />
                                  <span>Add an option</span>
                                </button>
                              </div>

                              {/* Form to add an option to this step */}
                              {newOption?.stepId === stepItem.id && (
                                <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl space-y-2 animate-fadeIn">
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <input
                                      type="text"
                                      value={newOption.name}
                                      onChange={(e) => setNewOption({ ...newOption, name: e.target.value })}
                                      placeholder="Option name, such as Oval base"
                                      aria-label="Option name"
                                      className="bg-white border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-bold text-stone-800 outline-none"
                                    />
                                    <div className="relative">
                                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 text-xs font-bold">$</span>
                                      <input
                                        type="number"
                                        value={newOption.surcharge}
                                        onChange={(e) => setNewOption({ ...newOption, surcharge: e.target.value })}
                                        placeholder="Extra cost (0 if included)"
                                        aria-label="Extra cost in dollars"
                                        step="any"
                                        min="0"
                                        className="w-full bg-white border border-stone-200 rounded-lg pl-6 pr-2 py-1.5 text-xs font-bold text-stone-800 outline-none"
                                      />
                                    </div>
                                    <input
                                      type="text"
                                      value={newOption.badge}
                                      onChange={(e) => setNewOption({ ...newOption, badge: e.target.value })}
                                      placeholder="Small label, such as Popular (optional)"
                                      aria-label="Small label (optional)"
                                      className="bg-white border border-stone-200 rounded-lg px-3 py-1.5 text-xs text-stone-700 outline-none"
                                    />
                                  </div>
                                  <div className="flex gap-2 items-center">
                                    <input
                                      type="text"
                                      value={newOption.image}
                                      onChange={(e) => setNewOption({ ...newOption, image: e.target.value })}
                                      placeholder="Photo link (optional)"
                                      aria-label="Photo link (optional)"
                                      className="flex-1 min-w-0 bg-white border border-stone-200 rounded-lg px-3 py-1.5 text-xs text-stone-700 outline-none"
                                    />
                                    <button
                                      type="button"
                                      data-testid="option-add"
                                      onClick={() => addOption(stepItem.id)}
                                      className="px-3 py-1.5 bg-stone-900 text-white rounded-lg text-xs font-bold hover:bg-stone-800 cursor-pointer shrink-0"
                                    >
                                      Add option
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Rendered Options */}
                              {(!stepItem.options || stepItem.options.length === 0) ? (
                                <p className="text-xs text-stone-400 italic py-2">
                                  No options yet. Use &ldquo;Add an option&rdquo; to give customers something to pick.
                                </p>
                              ) : (
                                <div className="space-y-2">
                                  {stepItem.options.map(opt => (
                                    <div
                                      key={opt.id}
                                      className="flex items-center justify-between p-2.5 bg-stone-50 border border-stone-200 rounded-xl"
                                    >
                                      <div className="flex items-center gap-3 flex-1 min-w-0">
                                        {opt.imageUrl ? (
                                          <img
                                            src={photoAtWidth(opt.imageUrl, 400)}
                                            alt={opt.name}
                                            referrerPolicy="no-referrer"
                                            className="w-10 h-10 rounded-lg object-cover border border-stone-200 shrink-0"
                                          />
                                        ) : (
                                          <div className="w-10 h-10 rounded-lg bg-stone-200/70 text-stone-600 flex items-center justify-center font-black text-xs shrink-0">
                                            {opt.name.substring(0, 2).toUpperCase()}
                                          </div>
                                        )}
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-xs font-bold text-stone-800 truncate">{opt.name}</span>
                                            {opt.badge && (
                                              <span className="text-[10px] font-bold px-1.5 py-0.2 bg-amber-100 text-amber-900 rounded">
                                                {opt.badge}
                                              </span>
                                            )}
                                            <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md ${
                                              opt.surcharge > 0
                                                ? 'bg-stone-200 text-stone-800'
                                                : 'bg-emerald-100 text-emerald-800'
                                            }`}>
                                              {opt.surcharge > 0 ? `+${dollars(opt.surcharge)}` : "Included"}
                                            </span>

                                            {waiting && <WaitingBadge count={waitingFor(opt)} />}
                                          </div>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2 shrink-0 ml-2">
                                        <button
                                          type="button"
                                          role="switch"
                                          aria-checked={opt.isActive !== false}
                                          data-testid={`option-toggle-${opt.id}`}
                                          onClick={() => switchOption(stepItem.id, opt.id)}
                                          title={opt.isActive !== false ? "Customers can pick this option. Tap to mark it not available." : "Customers see this option greyed out and can join its wait list. Tap to make it available."}
                                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-stone-200/60 transition-all cursor-pointer border border-stone-200/80 bg-white"
                                        >
                                          <span className={`text-[11px] font-extrabold ${opt.isActive !== false ? 'text-amber-800' : 'text-stone-500'}`}>
                                            {opt.isActive !== false ? "Available" : "Not available"}
                                          </span>
                                          <span className={`relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors duration-200 ease-in-out ${
                                            opt.isActive !== false ? 'bg-amber-500' : 'bg-stone-300'
                                          }`}>
                                            <span className={`inline-block h-3 w-3 m-0.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                                              opt.isActive !== false ? 'translate-x-3' : 'translate-x-0'
                                            }`} />
                                          </span>
                                        </button>

                                        <button
                                          type="button"
                                          data-testid={`option-delete-${opt.id}`}
                                          onClick={() => deleteOption(stepItem.id, opt)}
                                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                          title="Delete option"
                                          aria-label={`Delete the option ${opt.name}`}
                                        >
                                          <Trash2 size={14} />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        ));
                      })()}
                    </div>
                    </>
                    ) : (
                      <NotLoaded what="Your order steps" isLoading={steps === undefined} tryAgain={orderSteps.read} />
                    )}
                  </div>
                )}

                {/* Backups */}
                {activeTab === "system" && (
                  <div className="space-y-6 animate-fadeIn">
                    <h3 className="text-lg font-black text-stone-900">Backups</h3>

                    <div
                      data-testid="automatic-backups-section"
                      className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="basis-full sm:basis-0 grow min-w-0">
                          <h4 className="text-sm font-bold text-stone-900">Backups of the whole shop</h4>
                          <div className="text-xs text-stone-500 mt-0.5 max-w-prose space-y-2">
                            <p>
                              A backup is a copy of everything the studio keeps, such as orders, bags, supplies, custom order styles, bookkeeping, reviews and settings. It has the links to your photos, not the photos themselves. The shop makes one by itself about once a day and keeps it for 14 days.
                            </p>
                            <p>Download one now and then to have a copy of your own. If something is ever lost, whoever looks after the website can put it back from that file.</p>
                          </div>
                          {backups.value && (
                            <p data-testid="last-backup-timestamp" className="text-xs text-stone-600 mt-2">
                              Last backup:{" "}
                              <strong className="text-stone-900">{backups.value.length ? dayAndTime(backups.value[0].createdAt) : "none yet"}</strong>
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          data-testid="run-manual-backup-btn"
                          onClick={backUpNow}
                          disabled={isBackingUp}
                          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1C1814] hover:bg-[#7A5D33] text-white rounded-lg text-xs font-bold cursor-pointer transition-colors disabled:opacity-50 min-h-[44px]"
                        >
                          <RefreshCw size={13} className={isBackingUp ? "animate-spin" : ""} />
                          <span>{isBackingUp ? "Backing up…" : "Back up now"}</span>
                        </button>
                      </div>

                      {!backups.value ? (
                        <NotLoaded what="Your backups" isLoading={backups.value === undefined} tryAgain={backups.read} />
                      ) : backups.value.length === 0 ? (
                        <div className="py-4 text-center text-xs text-stone-500 bg-stone-50 rounded-lg border border-stone-200">
                          No backups to show yet. Press &ldquo;Back up now&rdquo; to make one.
                        </div>
                      ) : (
                        <div
                          data-testid="recent-backups-list"
                          className="max-h-60 overflow-y-auto divide-y divide-stone-200 bg-white rounded-lg border border-stone-200"
                        >
                          {backups.value.map((backup) => (
                            <div
                              key={backup.id}
                              data-testid={`backup-row-${backup.id}`}
                              className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-stone-900">{dayAndTime(backup.createdAt)}</div>
                                <div className="text-[11px] text-stone-500">{sizeInWords(backup.sizeBytes)}</div>
                              </div>
                              <button
                                type="button"
                                data-testid="download-backup-btn"
                                aria-label={`Download the backup from ${dayAndTime(backup.createdAt)}`}
                                onClick={() => downloadBackup(backup)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-[#7A5D33] text-white text-[11px] font-bold transition-colors cursor-pointer shrink-0 min-h-[44px]"
                              >
                                <Download size={12} />
                                <span>Download</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                      <div>
                        <h4 className="text-sm font-bold text-stone-900">Settings file</h4>
                        <p className="text-xs text-stone-500 mt-0.5 max-w-prose">
                          A small file with your deposit, social links, prices and add-ons, first photo and About page. It is not a backup of the whole shop; the backups above are.
                        </p>
                      </div>
                      {allRead ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              data-testid="download-settings-file"
                              onClick={downloadSettingsFile}
                              className="flex items-center gap-1.5 px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors min-h-[40px]"
                            >
                              <Download size={14} /> Download settings file
                            </button>
                            <input
                              type="file"
                              accept=".json"
                              ref={settingsFileInput}
                              onChange={loadSettingsFile}
                              className="hidden"
                            />
                            <button
                              type="button"
                              data-testid="load-settings-file"
                              onClick={() => settingsFileInput.current?.click()}
                              className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 rounded-lg text-xs font-bold cursor-pointer transition-colors min-h-[40px]"
                            >
                              <Upload size={14} /> Load a settings file
                            </button>
                          </div>
                          <p className="text-[11px] text-stone-500 max-w-prose">
                            Loading a file fills in the first four tabs. Nothing is saved until you press &ldquo;Save settings&rdquo;.
                          </p>
                        </>
                      ) : (
                        <NotLoaded what="Your settings" isLoading={isLoading} tryAgain={load} />
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-4 sm:px-6 py-4 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
            {footerNote && (
              <div
                data-testid="settings-message"
                data-tone={footerNote.isProblem ? "error" : "ok"}
                role={footerNote.isProblem ? "alert" : "status"}
                className={`basis-full sm:basis-0 grow min-w-0 font-bold text-xs px-3 py-1.5 rounded-lg animate-fadeIn flex items-start gap-1.5 border ${
                  footerNote.isProblem
                    ? "text-rose-900 bg-rose-50 border-rose-300"
                    : "text-emerald-800 bg-emerald-100 border-emerald-300"
                }`}
              >
                {footerNote.isProblem
                  ? <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  : <CheckCircle2 size={14} className="shrink-0 mt-0.5" />}
                <span>{footerNote.text}</span>
              </div>
            )}
            <div className="flex items-center gap-3 shrink-0 ml-auto">
              <button
                type="button"
                data-testid="settings-close"
                ref={leaveButton}
                onClick={asksBeforeClosing ? onClose : close}
                className="px-4 py-2 text-stone-600 hover:text-stone-900 font-bold text-xs cursor-pointer min-h-[40px]"
              >
                {asksBeforeClosing ? "Close without saving" : "Close"}
              </button>
              <button
                type="button"
                onClick={() => save("all", SETTINGS_PARTS, "Settings saved.")}
                data-testid="settings-save"
                disabled={Boolean(saving)}
                className="flex items-center gap-2 bg-[#1C1814] hover:bg-[#7A5D33] text-white px-6 py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                {saving === "all" && <RefreshCw size={16} className="animate-spin" />}
                Save settings
              </button>
            </div>
          </div>
        </div>
      </div>

      {stepToDelete && (
        <div
          className="fixed inset-0 z-[100000] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setStepToDelete(null)}
        >
          <CloseOnEscape close={() => setStepToDelete(null)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-step-title"
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-stone-200 p-6 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-step-title" className="font-serif text-lg font-bold text-stone-900 mb-3">
              Delete the step &ldquo;{stepToDelete.title}&rdquo;?
            </h3>
            <div className="bg-stone-50 rounded-xl p-3.5 border border-stone-200 text-xs text-stone-700 mb-5 leading-relaxed space-y-2">
              <p>
                {(stepToDelete.options?.length || 0) > 0
                  ? `Customers will no longer be asked this when they order a custom bag, and its ${stepToDelete.options.length === 1 ? "one option goes" : `${stepToDelete.options.length} options go`} with it.`
                  : "Customers will no longer be asked this when they order a custom bag."}
              </p>
              <p className="font-semibold text-stone-900">This can&apos;t be undone.</p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setStepToDelete(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-100 border border-stone-200 transition-colors cursor-pointer min-h-[44px]"
              >
                Keep the step
              </button>
              <button
                type="button"
                data-testid="confirm-delete-step"
                onClick={() => deleteStep(stepToDelete)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer shadow-xs min-h-[44px]"
              >
                Delete step
              </button>
            </div>
          </div>
        </div>
      )}

      {askAboutExampleSteps && (
        <div
          className="fixed inset-0 z-[100000] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setAskAboutExampleSteps(false)}
        >
          <CloseOnEscape close={() => setAskAboutExampleSteps(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="example-steps-title"
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-stone-200 p-6 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="example-steps-title" className="font-serif text-lg font-bold text-stone-900 mb-3">
              Add example steps?
            </h3>
            <div className="bg-stone-50 rounded-xl p-3.5 border border-stone-200 text-xs text-stone-700 mb-5 leading-relaxed space-y-2">
              <p>
                This adds {STARTER_ORDER_STEPS.length} steps to the custom order page: {STARTER_ORDER_STEPS.map((step) => step.title).join(", ")}.
              </p>
              <p>
                Customers see them straight away, with made-up options and prices such as &ldquo;{STARTER_ORDER_STEPS[0].options[1].name}&rdquo; for ${STARTER_ORDER_STEPS[0].options[1].surcharge} extra. Change them to what you really offer, or delete the ones you don&apos;t need.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setAskAboutExampleSteps(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-100 border border-stone-200 transition-colors cursor-pointer min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="confirm-add-example-steps"
                onClick={addExampleSteps}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-stone-900 hover:bg-stone-800 text-white transition-colors cursor-pointer shadow-xs min-h-[44px]"
              >
                Add example steps
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
