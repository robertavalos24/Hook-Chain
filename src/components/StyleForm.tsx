import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ImagePlus, Plus, X } from 'lucide-react';
import CloseOnEscape from './CloseOnEscape';
import { Box, FIELD, HINT, LABEL, QUIET } from './FormBox';
import { isHandleOnly, WITHOUT_DESCRIPTION } from '../lib/customStyles';
import { dollars } from '../lib/money';
import { isAiPhoto, realPhoto } from '../lib/realPhotos';
import { costInWords, partLine, partsToPick } from '../lib/styleCost';
import { blankSize, firstSize, HANDLES_ELSEWHERE, keptSizes, styleChanges, styleDraft, styleProblem, type SizeDraft, type StyleDraft } from '../lib/styleForm';
import { usePhotoUpload, type PhotoUpload } from '../lib/usePhotoUpload';
import { isValidImageUrl, photoAtWidth } from '../utils/cloudinary';

const HEADING = 'font-serif text-lg text-[#1C1814]';
const SMALL_BUTTON = 'min-h-[44px] px-4 inline-flex items-center gap-2 border border-stone-300 rounded-md bg-white text-[13px] text-stone-700 hover:border-stone-500 cursor-pointer disabled:opacity-50';
const MOST_PHOTOS = 8;
const RENAMED = 'The questions about handles and extras go by this name. After saving, check on the custom order page that the right ones still come up.';

/** Takes or chooses a photo on this device. */
function PhotoButton({ words, upload, onAdded, onProblem }: { words: string; upload: PhotoUpload; onAdded: (url: string) => void; onProblem: (why: string) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [isBusy, setIsBusy] = useState(false);
  const pick = async (picked?: File) => {
    if (!picked) return;
    onProblem('');
    setIsBusy(true);
    const { url, problem } = await upload.send(picked);
    setIsBusy(false);
    if (url) onAdded(url);
    else onProblem(problem);
    if (file.current) file.current.value = ''; // so the same photo can be picked again
  };
  return (
    <>
      <input ref={file} type="file" accept="image/*" aria-label={words} tabIndex={-1} className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
      <button type="button" disabled={isBusy} onClick={() => file.current?.click()} className={SMALL_BUTTON}>
        <ImagePlus size={16} aria-hidden="true" />
        {isBusy ? 'Uploading…' : words}
      </button>
    </>
  );
}

/** One photo with the ways to change it. `instead` is what customers see without one. */
function PhotoBox({ id, label, url, instead, upload, onChange }: { id: string; label: string; url: string; instead?: string; upload: PhotoUpload; onChange: (url: string) => void }) {
  const [byLink, setByLink] = useState(false);
  const [problem, setProblem] = useState('');
  const own = isValidImageUrl(url) ? url : '';
  const shown = own || (instead && isValidImageUrl(instead) ? instead : '');
  return (
    <div role="group" aria-label={label}>
      <span className={LABEL}>{label}</span>
      <div className="flex items-start gap-3">
        <span className="w-24 h-28 shrink-0 rounded-md border border-stone-200 bg-stone-100 overflow-hidden flex items-center justify-center text-stone-400">
          {shown ? (
            <img src={photoAtWidth(shown, 400)} alt="" className={`w-full h-full object-cover ${own ? '' : 'opacity-40'}`} />
          ) : (
            <ImagePlus size={20} aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0 flex-1 flex flex-col items-start">
          {instead !== undefined && !url && <p className="mb-2 text-[13px] text-[#4A4037]">Same as the style</p>}
          {upload.isOn && <PhotoButton words={url ? 'Change photo' : 'Add a photo'} upload={upload} onAdded={onChange} onProblem={setProblem} />}
          {upload.isOn && !byLink && <button type="button" onClick={() => setByLink(true)} className={QUIET}>Use a link instead</button>}
          {url && <button type="button" onClick={() => onChange('')} className={QUIET}>{instead === undefined ? 'Take this photo off' : 'Use the style’s photo'}</button>}
        </div>
      </div>
      {(byLink || upload.isOn === false) && (
        <div className="mt-2">
          <Box id={`${id}-link`} label="Photo link">
            <input type="text" inputMode="url" autoComplete="off" placeholder="https://" value={url} onChange={(e) => onChange(e.target.value.trim())} />
          </Box>
        </div>
      )}
      {isAiPhoto(url) && <p className={HINT}>This photo was made with AI, so the shop {realPhoto(url) ? 'shows a real one instead' : 'leaves it out'}.</p>}
      {problem && <p role="alert" className="mt-1 text-[12px] text-rose-700">{problem}</p>}
    </div>
  );
}

interface Props {
  /** The style that is changed. Without one, a new one is added. */
  style?: any;
  /** The studio's yarn and other supplies, for what one costs to make. */
  supplies: any[];
  /** Saves the changes. Answers why they weren't saved, or nothing when they were. */
  onSave: (changes: Record<string, unknown>) => Promise<string>;
  onClose: () => void;
}

/** Adds a custom order style, or changes one: first what customers see, then its sizes, then what it takes to make. */
export default function StyleForm({ style, supplies, onSave, onClose }: Props) {
  // The style as it was when the window opened: only what changes here since then is saved
  const [was] = useState(style);
  const [opened] = useState(() => styleDraft(style));
  const [draft, setDraft] = useState<StyleDraft>(opened);
  const [link, setLink] = useState('');
  const [photoProblem, setPhotoProblem] = useState('');
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);
  const [asks, setAsks] = useState(false);
  const [made, setMade] = useState(0);
  const upload = usePhotoUpload();
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => dialog.current?.focus(), []);

  /** Something is filled in or picked. Why the last try to save failed goes with it. */
  const change = (more: Partial<StyleDraft> | ((now: StyleDraft) => Partial<StyleDraft>)) => {
    setProblem('');
    setDraft((now) => ({ ...now, ...(typeof more === 'function' ? more(now) : more) }));
  };
  const changeSize = (key: string, more: Partial<SizeDraft>) => change((now) => ({ sizes: now.sizes.map((size) => (size.key === key ? { ...size, ...more } : size)) }));
  const type = (box: 'name' | 'price' | 'description' | 'dimensions' | 'hookSize' | 'skeins') => ({
    value: draft[box],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change({ [box]: e.target.value })
  });
  const typeSize = (size: SizeDraft, box: 'name' | 'price' | 'description' | 'dimensions' | 'skeins') => ({
    value: size[box],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => changeSize(size.key, { [box]: e.target.value })
  });

  const sizes = keptSizes(draft);
  const first = firstSize(draft);
  const isHandle = isHandleOnly(draft.name);
  const picks = partsToPick(supplies).filter((supply) => !draft.parts.some((part) => part.materialId === String(supply.id)));

  const addPhoto = (url: string) => {
    change((now) => ({ photos: [...now.photos.filter((each) => each !== url), url] }));
    setPhotoProblem('');
    setLink('');
  };
  const addLink = () => (isValidImageUrl(link) ? addPhoto(link.trim()) : setPhotoProblem('A photo link starts with https://.'));
  const addSize = () => {
    const key = `n${made + 1}`;
    setMade(made + 1);
    change((now) => ({ sizes: [...now.sizes, blankSize(key)] }));
    // Its first box is where typing goes on
    setTimeout(() => document.getElementById(`size-${key}-name`)?.focus(), 0);
  };
  /** One the shop knows goes with the next save, so it can still be kept. One that is new just goes. */
  const removeSize = (size: SizeDraft) => (size.saved ? changeSize(size.key, { isRemoved: true }) : change((now) => ({ sizes: now.sizes.filter((each) => each.key !== size.key) })));

  /** Closes the window, but asks first when something was typed. */
  const leave = () => (JSON.stringify(draft) === JSON.stringify(opened) && !link.trim() ? onClose() : setAsks(true));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const why = upload.isBusy
      ? 'A photo is still uploading. Try again in a moment.'
      : link.trim()
        ? 'You typed a photo link that isn’t added yet. Press “Add”, or empty its box.'
        : styleProblem(draft);
    if (why) return setProblem(why);
    const changes = styleChanges(draft, was);
    if (was && !Object.keys(changes).length) return onClose();
    setProblem('');
    setSaving(true);
    const notSaved = await onSave(changes);
    setSaving(false);
    if (notSaved) setProblem(notSaved);
    else onClose();
  };

  return (
    <div className="fixed inset-0 z-[99999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <CloseOnEscape close={() => (asks ? setAsks(false) : leave())} busy={saving} />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="style-form-title"
        tabIndex={-1}
        className="w-full max-w-2xl max-h-full flex flex-col bg-white border border-stone-200 rounded-2xl shadow-2xl outline-none animate-fadeIn"
      >
        <div className="flex items-center justify-between pl-5 pr-3 py-3 border-b border-stone-200">
          <h3 id="style-form-title" className="min-w-0 truncate font-serif font-bold text-lg text-stone-900">{was ? `Edit ${opened.name || 'style'}` : 'New style'}</h3>
          <button type="button" onClick={leave} disabled={saving} title="Close" aria-label="Close" className="min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer disabled:opacity-40">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={save} data-testid="recipe-editor" className="min-h-0 flex flex-col">
          {/* The padding keeps all of a box in sight when Tab goes to it, not only its first line */}
          <div className="min-h-0 overflow-y-auto scroll-pb-12 px-5 py-4 space-y-7">
            <section className="space-y-4">
              {isHandle ? (
                <p className="p-3 rounded-md bg-[#F5F0E8] text-[13px] text-[#4A4037]">{HANDLES_ELSEWHERE}</p>
              ) : (
                <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
                  <input type="checkbox" checked={draft.isShown} onChange={(e) => change({ isShown: e.target.checked })} className="w-5 h-5 shrink-0 accent-[#7A5D33]" />
                  <span>
                    <span className="block text-[15px] font-medium text-[#1C1814]">Show in the shop</span>
                    <span className="block text-[12px] text-[#6B5D4F]">{draft.isShown ? 'Customers can order it.' : 'Only you can see it.'}</span>
                  </span>
                </label>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <PhotoBox id="style-photo" label="Main photo" url={draft.photo} upload={upload} onChange={(photo) => change({ photo })} />
                <div className="space-y-4">
                  <Box id="style-name" label="Name" hint={was && opened.name && draft.name.trim() !== opened.name ? RENAMED : undefined}>
                    <input type="text" autoComplete="off" {...type('name')} />
                  </Box>
                  <Box
                    id="style-price"
                    label="Price ($)"
                    hint={!sizes.length ? undefined : `Shown as the starting price. ${sizes.every((size) => size.price.trim()) ? 'Customers pay the price of the size they pick.' : 'A size without a price of its own costs this too.'}`}
                  >
                    <input type="text" inputMode="decimal" autoComplete="off" {...type('price')} />
                  </Box>
                </div>
              </div>
              <Box id="style-description" label="Description" hint={draft.description.trim() ? undefined : `Left empty, customers read: ${WITHOUT_DESCRIPTION}`}>
                <textarea rows={3} {...type('description')} />
              </Box>
              <Box id="style-dimensions" label="Measurements">
                <input type="text" autoComplete="off" placeholder='e.g. 9.5" L x 5" W x 4.5" H' {...type('dimensions')} />
              </Box>

              <div role="group" aria-label="More photos">
                <span className={LABEL}>More photos</span>
                <p className="mb-2 text-[12px] text-[#6B5D4F]">Customers can look at these next to the main photo while they put their bag together.</p>
                {draft.photos.length > 0 && (
                  <ul className="mb-2 flex flex-wrap gap-3">
                    {draft.photos.map((url, nth) => (
                      <li key={url} className="w-20 text-center">
                        <img src={photoAtWidth(url, 400)} alt="" className="w-20 h-24 rounded-md border border-stone-200 object-cover" />
                        <button type="button" aria-label={`Take photo ${nth + 1} off`} onClick={() => change({ photos: draft.photos.filter((each) => each !== url) })} className={QUIET}>Take off</button>
                      </li>
                    ))}
                  </ul>
                )}
                {draft.photos.length < MOST_PHOTOS && (
                  <div className="flex flex-wrap items-end gap-3">
                    {upload.isOn && <PhotoButton words="Add a photo" upload={upload} onAdded={addPhoto} onProblem={setPhotoProblem} />}
                    <div className="flex-1 min-w-[220px]">
                      <label htmlFor="style-more-link" className={LABEL}>{upload.isOn ? 'Or its link' : 'Photo link'}</label>
                      <div className="flex gap-2">
                        <input
                          id="style-more-link"
                          type="text"
                          inputMode="url"
                          autoComplete="off"
                          placeholder="https://"
                          className={FIELD}
                          value={link}
                          onChange={(e) => { setLink(e.target.value); setPhotoProblem(''); setProblem(''); }}
                          onKeyDown={(e) => {
                            if (e.key !== 'Enter') return;
                            e.preventDefault(); // it adds the photo, and doesn't save the style
                            addLink();
                          }}
                        />
                        <button type="button" onClick={addLink} disabled={!link.trim()} className={SMALL_BUTTON}>Add</button>
                      </div>
                    </div>
                  </div>
                )}
                {photoProblem && <p role="alert" className="mt-1 text-[12px] text-rose-700">{photoProblem}</p>}
              </div>
            </section>

            <section>
              <h4 className={HEADING}>Sizes</h4>
              <p className="mb-3 text-[13px] text-[#6B5D4F]">Or versions, such as “Top handles”.{draft.sizes.length > 0 && ' A box you leave empty is the same as the style.'}</p>
              {draft.sizes.length > 0 && (
                <ul className="mb-3 rounded-md border border-stone-300 divide-y divide-stone-200">
                  {draft.sizes.map((size) => (
                    <li key={size.key} data-testid={`style-size-${size.key}`}>
                      {size.isRemoved ? (
                        <p className="px-3 py-1 flex items-center justify-between gap-3 text-[13px] text-[#4A4037]">
                          <span><strong className="font-medium text-[#1C1814]">{size.name}</strong> goes when you save.</span>
                          <button type="button" onClick={() => changeSize(size.key, { isRemoved: false })} className={QUIET}>Keep it</button>
                        </p>
                      ) : (
                        <details open={!size.saved || undefined} className="group">
                          <summary className="list-none [&::-webkit-details-marker]:hidden flex items-center gap-3 min-h-[56px] px-3 py-2 cursor-pointer">
                            <span className="min-w-0 flex-1">
                              <span className="block text-[15px] font-medium text-[#1C1814]">{size.name.trim() || 'New size'}</span>
                              {(size === first || !size.isShown) && <span className="block text-[12px] text-[#6B5D4F]">{size.isShown ? 'Customers start with this one' : 'Hidden from customers'}</span>}
                            </span>
                            <span className="shrink-0 text-[14px] text-[#1C1814]">{size.price.trim() || draft.price.trim() ? dollars(size.price.trim() || draft.price) : ''}</span>
                            <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-stone-500 transition-transform group-open:rotate-180" />
                          </summary>
                          <div className="px-3 pt-1 pb-3 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <Box id={`size-${size.key}-name`} label="Name" hint={size.saved && size.name.trim() !== String(size.saved.name).trim() ? RENAMED : undefined}>
                                <input type="text" autoComplete="off" {...typeSize(size, 'name')} />
                              </Box>
                              <Box id={`size-${size.key}-price`} label="Price ($)">
                                <input type="text" inputMode="decimal" autoComplete="off" placeholder={draft.price} {...typeSize(size, 'price')} />
                              </Box>
                            </div>
                            <Box id={`size-${size.key}-description`} label="Description">
                              <textarea rows={2} {...typeSize(size, 'description')} />
                            </Box>
                            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4">
                              <Box id={`size-${size.key}-dimensions`} label="Measurements">
                                <input type="text" autoComplete="off" placeholder={draft.dimensions} {...typeSize(size, 'dimensions')} />
                              </Box>
                              <Box id={`size-${size.key}-skeins`} label="Skeins of yarn">
                                <input type="text" inputMode="decimal" autoComplete="off" placeholder={draft.skeins} {...typeSize(size, 'skeins')} />
                              </Box>
                            </div>
                            <PhotoBox id={`size-${size.key}-photo`} label="Photo" url={size.photo} instead={draft.photo} upload={upload} onChange={(photo) => changeSize(size.key, { photo })} />
                            <div>
                              <label className="flex items-center gap-3 min-h-[44px] text-[14px] text-[#1C1814] cursor-pointer">
                                <input type="checkbox" checked={size.isShown} onChange={(e) => changeSize(size.key, { isShown: e.target.checked })} className="w-5 h-5 shrink-0 accent-[#7A5D33]" />
                                Customers can pick this one
                              </label>
                              {size.isShown && (
                                <label className="flex items-center gap-3 min-h-[44px] text-[14px] text-[#1C1814] cursor-pointer">
                                  <input type="radio" name="style-first-size" checked={size === first} onChange={() => change({ first: size.key })} className="w-5 h-5 shrink-0 accent-[#7A5D33]" />
                                  Customers start with this one
                                </label>
                              )}
                            </div>
                            <button type="button" onClick={() => removeSize(size)} className="min-h-[44px] text-[13px] text-rose-700 underline underline-offset-2 cursor-pointer">Remove this size</button>
                          </div>
                        </details>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" onClick={addSize} className={SMALL_BUTTON}><Plus size={16} aria-hidden="true" />Add a size</button>
            </section>

            <section>
              <h4 className={HEADING}>To make one</h4>
              <p className="mb-3 text-[13px] text-[#6B5D4F]">Only you see this.</p>
              <div className="grid grid-cols-2 gap-4">
                <Box id="style-skeins" label="Skeins of yarn">
                  <input type="text" inputMode="decimal" autoComplete="off" placeholder="e.g. 2" {...type('skeins')} />
                </Box>
                <Box id="style-hook" label="Hook size">
                  <input type="text" autoComplete="off" placeholder="e.g. 7.0mm" {...type('hookSize')} />
                </Box>
              </div>
              <div role="group" aria-label="Other parts" className="mt-4">
                <span className={LABEL}>Other parts</span>
                {draft.parts.map((part, nth) => {
                  const { name, cost } = partLine(part, supplies);
                  return (
                    <div key={`${part.materialId}_${nth}`} className="py-1 flex items-center gap-3">
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`How many: ${name}`}
                        value={part.quantity}
                        onChange={(e) => change({ parts: draft.parts.map((each, i) => (i === nth ? { ...each, quantity: e.target.value } : each)) })}
                        className="w-16 min-h-[44px] px-2 text-center text-[15px] bg-white border border-stone-300 rounded-md focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33]"
                      />
                      <span className="min-w-0 flex-1 text-[14px] text-[#1C1814]">
                        {name}
                        {(part.isIncluded === false || cost === null) && <span className="block text-[12px] text-[#6B5D4F]">{part.isIncluded === false ? 'Customers pay for it by itself, so it isn’t counted here' : 'Its cost isn’t filled in yet'}</span>}
                      </span>
                      {cost !== null && part.isIncluded !== false && <span className="shrink-0 text-[14px] text-[#1C1814]">{dollars(cost)}</span>}
                      <button type="button" aria-label={`Remove ${name}`} title="Remove" onClick={() => change({ parts: draft.parts.filter((_, i) => i !== nth) })} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer">
                        <X size={16} />
                      </button>
                    </div>
                  );
                })}
                {picks.length > 0 ? (
                  <select
                    aria-label="Add a part"
                    value=""
                    onChange={(e) => change({ parts: [...draft.parts, { materialId: e.target.value, quantity: '1', notes: picks.find((supply) => String(supply.id) === e.target.value)?.name }] })}
                    className={`${FIELD} mt-1 cursor-pointer`}
                  >
                    <option value="">Add a part</option>
                    {picks.map((supply) => <option key={supply.id} value={supply.id}>{supply.name}</option>)}
                  </select>
                ) : (
                  <p className={HINT}>{draft.parts.length ? 'More parts can be picked' : 'Clasps, rings and other parts can be picked here'} once they are under “Yarn colours &amp; supplies”.</p>
                )}
              </div>
              <p role="status" className="mt-4 p-3 rounded-md bg-[#F5F0E8] text-[13px] text-[#4A4037]">{costInWords(draft, supplies)}</p>
            </section>
          </div>

          <div className="px-5 py-3 border-t border-stone-200 space-y-3">
            {problem && <p role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-md text-[13px] text-rose-700">{problem}</p>}
            {asks ? (
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <p role="alert" className="mr-auto text-[13px] text-[#1C1814]">What you changed isn’t saved yet.</p>
                <button type="button" onClick={onClose} className={SMALL_BUTTON}>Close without saving</button>
                <button type="button" onClick={() => setAsks(false)} className="min-h-[44px] px-5 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-md text-[13px] font-medium transition-colors cursor-pointer">Keep editing</button>
              </div>
            ) : (
              <div className="flex items-center justify-end gap-2.5">
                <button type="button" onClick={leave} disabled={saving} className={SMALL_BUTTON}>Cancel</button>
                <button type="submit" disabled={saving} className="min-h-[44px] px-5 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-md text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-50">
                  {saving ? 'Saving…' : was ? 'Save changes' : 'Add style'}
                </button>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
