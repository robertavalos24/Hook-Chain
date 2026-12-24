import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { dollars } from '../lib/money';
import { priceProblem, typedPrice, type PriceChange, type PriceList, type PriceRow, type QuoteDifference } from '../lib/priceList';
import { readReply, sendSave, whyNotSaved } from '../lib/studioSave';

/** What was typed and isn't saved yet, by price. */
export type TypedPrices = Record<string, string>;

interface Props {
  /** Kept by the page around this one, so that a look at another screen loses nothing. */
  typed: TypedPrices;
  setTyped: React.Dispatch<React.SetStateAction<TypedPrices>>;
  /** After a save: the rest of the studio reads the new prices. */
  onSaved: () => void;
  showToast: (message: string, tone?: 'success' | 'error') => void;
}

type ShopPrices = PriceList & { quotes: { followsShop: boolean; differences: QuoteDifference[] } };

const keyOf = ({ kind, id, part }: PriceRow) => JSON.stringify([kind, id, part ?? '']);
const inBox = (price: number | null) => (price === null ? '' : String(price));
const extra = (amount: number) => (amount > 0 ? `+${dollars(amount)}` : 'Included');

const card = 'bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 shadow-xs';
const darkButton = 'min-h-[44px] px-5 rounded-xl bg-[#1C1917] text-white text-sm font-semibold hover:bg-[#7A5D33] transition-colors cursor-pointer disabled:opacity-50';
const select = 'mt-1 w-full min-h-[44px] px-3 rounded-lg border border-stone-300 bg-[#FAF8F5] text-sm text-[#1C1917]';

/** Every price of a custom bag on one page: the base prices, then what each yarn colour and option adds. */
export function PricesPage({ typed, setTyped, onSaved, showToast }: Props) {
  /** Undefined until they are read, null when they couldn't be. */
  const [prices, setPrices] = useState<ShopPrices | null | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState('');

  const load = async () => {
    const { ok, body } = await readReply(fetch('/api/price-list', { signal: AbortSignal.timeout?.(20_000) }));
    setPrices((now) => (ok && body.data) || now || null);
    return ok;
  };
  useEffect(() => { load(); }, []);

  if (!prices) {
    return prices === undefined ? (
      <p role="status" className="py-16 text-center text-sm text-stone-500">Loading…</p>
    ) : (
      <div role="alert" className={`${card} text-center`}>
        <AlertCircle size={28} className="mx-auto text-[#8F1D38] mb-3" aria-hidden="true" />
        <p className="text-sm text-stone-700 mb-4">The prices couldn&apos;t be loaded. Check your connection and try again.</p>
        <button type="button" className={darkButton} onClick={() => { setPrices(undefined); load(); }}>Try again</button>
      </div>
    );
  }

  const { styles, yarns, steps, quotes } = prices;
  const rows: PriceRow[] = [...styles.flatMap((style) => [style, ...style.sizes]), ...yarns, ...steps.flatMap((step) => step.options)];
  const boxOf = (row: PriceRow) => typed[keyOf(row)] ?? inBox(row.price);
  const problemOf = (row: PriceRow) => (keyOf(row) in typed ? priceProblem(row.kind, boxOf(row)) : '');
  const changed = rows.filter((row) => keyOf(row) in typed && (problemOf(row) || typedPrice(row.kind, boxOf(row)) !== row.price));
  const type = (row: PriceRow, value: string) => {
    setProblem('');
    setTyped((now) => ({ ...now, [keyOf(row)]: value }));
  };

  const save = async () => {
    const wrong = changed.find(problemOf);
    if (wrong) return setProblem(`${wrong.name} ${problemOf(wrong)}.`);
    setIsSaving(true);
    const changes: PriceChange[] = changed.map((row) => ({ kind: row.kind, id: row.id, part: row.part, was: row.price, now: typedPrice(row.kind, boxOf(row)) }));
    const reply = await sendSave('PUT', '/api/price-list', { changes });
    if (reply.ok) {
      // The page shows what was saved, also when the list can't be read again right away
      const sent = new Map(changed.map((row, i) => [keyOf(row), changes[i].now]));
      const now = <Row extends PriceRow>(row: Row): Row => (sent.has(keyOf(row)) ? { ...row, price: sent.get(keyOf(row))! } : row);
      setPrices({
        ...prices,
        styles: styles.map((style) => ({ ...now(style), sizes: style.sizes.map(now) })),
        yarns: yarns.map(now),
        steps: steps.map((step) => ({ ...step, options: step.options.map(now) })),
      });
      setTyped({});
      showToast(`${changes.length === 1 ? 'Price' : `${changes.length} prices`} saved. Customers see the new ${changes.length === 1 ? 'price' : 'prices'} now.`);
      onSaved();
      await load();
    } else {
      setProblem(whyNotSaved(reply, "The prices weren't saved. Check your connection and try again."));
    }
    setIsSaving(false);
  };

  const useInQuotes = async () => {
    setIsSaving(true);
    const reply = await sendSave('POST', '/api/price-list/use-in-quotes', {});
    setIsSaving(false);
    if (!reply.ok) return showToast("That wasn't saved. Check your connection and try again.", 'error');
    setPrices({ ...prices, quotes: { followsShop: true, differences: [] } });
    showToast('New quotes use these prices now.');
  };

  const box = (row: PriceRow, label: string, placeholder = '0') => {
    const wrong = problemOf(row);
    return (
      <span className="shrink-0 text-right">
        <span className={`inline-flex items-center rounded-lg border bg-[#FAF8F5] focus-within:border-[#7A5D33] ${wrong ? 'border-[#8F1D38]' : changed.includes(row) ? 'border-[#7A5D33] ring-1 ring-[#7A5D33]' : 'border-stone-300'}`}>
          <span className="pl-3 text-sm text-stone-500" aria-hidden="true">{row.kind === 'yarn' || row.kind === 'option' ? '+$' : '$'}</span>
          <input
            type="text"
            inputMode="decimal"
            value={boxOf(row)}
            placeholder={placeholder}
            onChange={(e) => type(row, e.target.value)}
            aria-label={label}
            aria-invalid={Boolean(wrong)}
            className="w-20 min-h-[44px] px-2 bg-transparent text-right text-base sm:text-sm font-semibold text-[#1C1917] placeholder:font-normal placeholder:text-stone-500 focus:outline-none"
          />
        </span>
        {wrong && <span className="block text-xs text-[#8F1D38] mt-1 max-w-[12rem]">This {wrong}.</span>}
      </span>
    );
  };

  const styleRows = (all: PriceList['styles']) =>
    all.map((style) => (
      <li key={keyOf(style)} className="py-3 first:pt-0 last:pb-0">
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[#1C1917]">{style.name}</span>
            {style.sizes.length > 0 && <span className="block text-xs text-stone-600">Shown as the starting price</span>}
          </span>
          {box(style, `Base price of the ${style.name}`)}
        </div>
        {style.sizes.length > 0 && (
          <ul className="mt-2 ml-1 pl-3 sm:pl-4 border-l-2 border-stone-200 space-y-2">
            {style.sizes.map((size) => (
              <li key={keyOf(size)} className="flex items-center justify-between gap-3">
                <span className="min-w-0 text-sm text-stone-700">
                  {size.name}
                  {!size.isLive && <span className="block text-xs text-stone-600">Hidden from customers</span>}
                </span>
                {box(size, `Price of the ${style.name} in ${size.name}`, boxOf(style) || '0')}
              </li>
            ))}
          </ul>
        )}
      </li>
    ));

  const live = styles.filter((style) => style.isLive);
  const notLive = styles.filter((style) => !style.isLive);

  return (
    <div data-testid="prices-page" className="pb-28">
      <p className="text-sm text-stone-600 mb-5 max-w-2xl">
        A custom bag costs its base price, plus what the yarn colour and each option add. Change any price here, then save them all at once.
      </p>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <section className={card} aria-labelledby="base-prices">
            <h3 id="base-prices" className="font-serif text-lg text-[#1C1917]">Base prices</h3>
            <p className="text-xs text-stone-600 mb-4">An empty box for a size means it costs the same as its style.</p>
            {live.length ? <ul className="divide-y divide-stone-100">{styleRows(live)}</ul> : <p className="text-sm text-stone-600">No style is in the shop yet.</p>}
            {notLive.length > 0 && (
              <details className="mt-4 border-t border-stone-100 pt-2" open={notLive.some((style) => [style, ...style.sizes].some((row) => changed.includes(row))) || undefined}>
                <summary className="min-h-[44px] flex items-center text-sm text-stone-600 cursor-pointer">Styles customers can&apos;t see ({notLive.length})</summary>
                <ul className="divide-y divide-stone-100 pt-2">{styleRows(notLive)}</ul>
              </details>
            )}
          </section>

          <section className={card} aria-labelledby="yarn-prices">
            <h3 id="yarn-prices" className="font-serif text-lg text-[#1C1917]">Add for yarn</h3>
            <p className="text-xs text-stone-600 mb-4">0 means the colour is included in the base price.</p>
            {yarns.length ? (
              <ul className="grid sm:grid-cols-2 gap-x-8 gap-y-2">
                {yarns.map((yarn) => (
                  <li key={keyOf(yarn)} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 min-w-0 text-sm text-[#1C1917]">
                      {yarn.hex && <span className="w-4 h-4 rounded-full border border-stone-300 shrink-0" style={{ backgroundColor: yarn.hex }} aria-hidden="true" />}
                      {yarn.name}
                    </span>
                    {yarn.isIncluded ? <span className="min-h-[44px] flex items-center text-sm text-stone-600">Always included</span> : box(yarn, `Extra for ${yarn.name} yarn`)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-600">Add your yarn under &ldquo;Yarn colours &amp; supplies&rdquo; first.</p>
            )}
          </section>

          <section className={card} aria-labelledby="option-prices">
            <h3 id="option-prices" className="font-serif text-lg text-[#1C1917]">Add for options</h3>
            <p className="text-xs text-stone-600 mb-4">0 means the option is included. Add or remove options in Settings, under &ldquo;Custom order steps&rdquo;.</p>
            <div className="space-y-5">
              {steps.filter((step) => step.options.length).map((step) => (
                <div key={step.id}>
                  <h4 className="text-xs font-bold text-stone-700 border-b border-stone-100 pb-1.5 mb-2">
                    {step.title}
                    {step.bags.length > 0 && <span className="font-normal text-stone-600"> (some bags only)</span>}
                  </h4>
                  <ul className="grid sm:grid-cols-2 gap-x-8 gap-y-2">
                    {step.options.map((option) => (
                      <li key={keyOf(option)} className="flex items-center justify-between gap-3">
                        <span className="min-w-0 text-sm text-[#1C1917]">
                          {option.name}
                          {!option.isAvailable && <span className="block text-xs text-stone-600">Not available now</span>}
                        </span>
                        {box(option, `Extra for ${option.name}, ${step.title}`)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <PriceCheck prices={prices} priceOf={(row) => (problemOf(row) ? row.price : typedPrice(row.kind, boxOf(row)))} />
          {!quotes.followsShop && <QuotePrices differences={quotes.differences} isSaving={isSaving} hasChanges={changed.length > 0} onUse={useInQuotes} />}
        </div>
      </div>

      {(changed.length > 0 || problem) && (
        <div className="fixed z-20 inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] md:left-auto md:right-8 md:bottom-6 md:w-[30rem] bg-white border border-stone-300 rounded-2xl shadow-lg p-3 sm:px-5 flex flex-wrap items-center justify-between gap-3" data-testid="prices-save-bar">
          <p role={problem ? 'alert' : 'status'} className={`text-sm ${problem ? 'text-[#8F1D38]' : 'text-stone-700'}`}>
            {problem || `${changed.length} ${changed.length === 1 ? 'price' : 'prices'} changed, not saved yet`}
          </p>
          <div className="flex gap-2 ml-auto">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => { setTyped({}); setProblem(''); load(); }}
              className="min-h-[44px] px-4 rounded-xl border border-stone-300 text-sm text-stone-700 hover:bg-stone-50 cursor-pointer disabled:opacity-50"
            >
              Undo
            </button>
            <button type="button" disabled={isSaving || !changed.length} onClick={save} data-testid="save-prices" className={darkButton}>
              {isSaving ? 'Saving…' : 'Save prices'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Puts one bag together and adds it up, with the prices as they are typed. */
function PriceCheck({ prices, priceOf }: { prices: PriceList; priceOf: (row: PriceRow) => number | null }) {
  const { styles, yarns, steps } = prices;
  const [styleId, setStyleId] = useState('');
  const [sizePart, setSizePart] = useState('');
  const [yarnId, setYarnId] = useState('');
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const style = styles.find((each) => each.id === styleId) ?? styles[0];
  if (!style) return null;
  const size = style.sizes.find((each) => each.part === sizePart) ?? style.sizes.find((each) => each.isFirst) ?? style.sizes[0];
  const yarn = yarns.find((each) => each.id === yarnId);
  const options = steps.flatMap((step) => step.options.filter((option) => picked[step.id]?.includes(option.part!)));

  const base = (size && priceOf(size)) ?? priceOf(style) ?? 0;
  const lines = [...(yarn ? [{ name: `${yarn.name} yarn`, row: yarn as PriceRow }] : []), ...options.map((option) => ({ name: option.name, row: option as PriceRow }))];
  const total = lines.reduce((sum, { row }) => sum + (priceOf(row) ?? 0), base);

  return (
    <section className={card} aria-labelledby="price-check" data-testid="price-check">
      <h3 id="price-check" className="font-serif text-lg text-[#1C1917]">Price check</h3>
      <p className="text-xs text-stone-600 mb-4">Put a bag together to see its total. Prices you typed count before you save them.</p>
      <div className="space-y-3">
        <label className="block text-xs font-semibold text-stone-700">
          Bag
          <select className={select} value={style.id} onChange={(e) => { setStyleId(e.target.value); setSizePart(''); }}>
            {styles.map((each) => <option key={each.id} value={each.id}>{each.name}</option>)}
          </select>
        </label>
        {size && (
          <label className="block text-xs font-semibold text-stone-700">
            Size or style
            <select className={select} value={size.part} onChange={(e) => setSizePart(e.target.value)}>
              {style.sizes.map((each) => <option key={each.part} value={each.part}>{each.name}</option>)}
            </select>
          </label>
        )}
        {yarns.length > 0 && (
          <label className="block text-xs font-semibold text-stone-700">
            Yarn colour
            <select className={select} value={yarnId} onChange={(e) => setYarnId(e.target.value)}>
              <option value="">Any included colour</option>
              {yarns.map((each) => <option key={each.id} value={each.id}>{each.name}</option>)}
            </select>
          </label>
        )}
        {steps.filter((step) => step.options.length).map((step) =>
          step.isMulti ? (
            <fieldset key={step.id}>
              <legend className="text-xs font-semibold text-stone-700">{step.title}</legend>
              {step.options.map((option) => (
                <label key={option.part} className="flex items-center gap-2.5 min-h-[44px] text-sm text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    className="w-4 h-4 accent-[#7A5D33]"
                    checked={Boolean(picked[step.id]?.includes(option.part!))}
                    onChange={(e) => {
                      const others = (picked[step.id] ?? []).filter((part) => part !== option.part);
                      setPicked({ ...picked, [step.id]: e.target.checked ? [...others, option.part!] : others });
                    }}
                  />
                  {option.name}
                </label>
              ))}
            </fieldset>
          ) : (
            <label key={step.id} className="block text-xs font-semibold text-stone-700">
              {step.title}
              <select className={select} value={picked[step.id]?.[0] ?? ''} onChange={(e) => setPicked({ ...picked, [step.id]: e.target.value ? [e.target.value] : [] })}>
                <option value="">None picked</option>
                {step.options.map((option) => <option key={option.part} value={option.part}>{option.name}</option>)}
              </select>
            </label>
          )
        )}
      </div>
      <dl className="mt-4 pt-3 border-t border-stone-200 space-y-1.5 text-sm">
        <div className="flex justify-between gap-3"><dt className="text-stone-700">{size?.name ?? style.name}</dt><dd className="font-semibold">{dollars(base)}</dd></div>
        {lines.map(({ name, row }) => (
          <div key={keyOf(row)} className="flex justify-between gap-3"><dt className="text-stone-700">{name}</dt><dd>{extra(priceOf(row) ?? 0)}</dd></div>
        ))}
        <div className="flex justify-between gap-3 pt-2 border-t border-stone-200 text-base font-bold text-[#1C1917]"><dt>Total</dt><dd data-testid="price-check-total">{dollars(total)}</dd></div>
      </dl>
    </section>
  );
}

/** Until the studio says so, quotes keep their own older prices. This shows what would change. */
function QuotePrices({ differences, isSaving, hasChanges, onUse }: { differences: QuoteDifference[]; isSaving: boolean; hasChanges: boolean; onUse: () => void }) {
  const before = ({ was, isPercent }: QuoteDifference) => (was === null ? 'No price' : isPercent ? `${was}%` : dollars(was));
  return (
    <section className={card} aria-labelledby="quote-prices" data-testid="quote-prices">
      <h3 id="quote-prices" className="font-serif text-lg text-[#1C1917]">Use these prices for quotes</h3>
      <p className="text-xs text-stone-600 mb-3">
        &ldquo;Quote a price&rdquo; still uses its own older list. {differences.length ? 'With these prices, this changes:' : 'The prices on both lists are the same today.'}
      </p>
      {differences.length > 0 && (
        <table className="w-full text-sm mb-3">
          <thead><tr className="text-xs text-stone-600 text-left"><th className="font-normal pb-1">For</th><th className="font-normal pb-1 text-right">Quotes now</th><th className="font-normal pb-1 text-right">Shop</th></tr></thead>
          <tbody>
            {differences.map((each) => (
              <tr key={each.name} className="border-t border-stone-100">
                <td className="py-1.5 pr-2 first-letter:uppercase">{each.name}</td>
                <td className="py-1.5 text-right text-stone-600">{before(each)}</td>
                <td className="py-1.5 text-right font-semibold">{dollars(each.now)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-xs text-stone-600 mb-3">Yarn colours and options with an extra charge join the quote list too. Quotes you already saved keep their prices.</p>
      <button type="button" disabled={isSaving || hasChanges} onClick={onUse} data-testid="use-prices-in-quotes" className={`${darkButton} w-full`}>
        Use these prices in quotes
      </button>
      {hasChanges && <p className="text-xs text-stone-600 mt-2">Save or undo your price changes first.</p>}
    </section>
  );
}
