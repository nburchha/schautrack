import { useNavigate } from 'react-router';
import { Suspense, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Barcode, CalendarClock, ChevronLeft, PencilLine, Sparkles } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { createEntry, setEatenAt } from '@/api/entries';
import { trackSavedFood } from '@/api/savedFoods';
import { useAuth } from '@/hooks/useAuth';
import { useDashboardConfig } from '@/hooks/useDashboardConfig';
import { MIN_QUERY, useFoodSearch } from '@/components/FoodSearch/useFoodSearch';
import { FoodResults } from '@/components/FoodSearch/FoodResults';
import { Sheet, type Detent } from '@/components/ui/Sheet';
import { SheetStack, type SheetPage } from '@/components/ui/SheetStack';
import { GlassButton } from '@/components/ui/GlassButton';
import { SearchField } from '@/components/ui/SearchField';
import { ButtonRow, ListSection } from '@/components/ui/List';
import { Badge } from '@/components/ui/Badge';
import { basketReducer, emptyBasket, planLog } from '@/lib/basket';
import { toEatenAt, todayIn } from '@/lib/eatenAt';
import { lazyRoute } from '@/lib/lazyRoute';
import { useAuthStore } from '@/stores/authStore';
import { useToastStore } from '@/stores/toastStore';
import type { Food } from '@/types';
import GramsPage from './GramsPage';
import ManualEntryPage, { type ManualPrefill } from './ManualEntryPage';
import WhenPage, { type When } from './WhenPage';
import FavoritesSection from './FavoritesSection';
import BasketBar from './BasketBar';

// The scanner pulls in the barcode decoder and the photo modal the camera
// code: each is only fetched on first open.
const BarcodeScanModal = lazyRoute(() => import('@/pages/Dashboard/BarcodeScanModal'));
const AIPhotoModal = lazyRoute(() => import('@/pages/Dashboard/AIPhotoModal'));

/** A past day has no "now" to fall back on, so the time starts at a plausible morning hour. */
const PAST_DAY_TIME = '09:00';
const MAX_NAME = 120;

type Page =
  | { kind: 'grams'; key: string; food: Food }
  | { kind: 'manual'; key: string; prefill?: ManualPrefill }
  | { kind: 'when'; key: string };

/**
 * "Add food": search the catalog, scan, estimate from a photo, type a total, or
 * tap a favorite. Everything lands in a basket first; Log turns the catalog
 * lines into ONE entry with components and each favorite into its own entry.
 * Typing a total ("Enter manually") is its own page and logs by itself.
 */
export default function AddSheet({ open, onClose, date }: { open: boolean; onClose: () => void; date: string }) {
  const { t } = useTranslation('dashboard');
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const navigate = useNavigate();
  const { user } = useAuth();
  const config = useDashboardConfig();
  const barcodeEnabled = useAuthStore((s) => s.barcodeEnabled);
  const tz = user?.timezone;
  const todayStr = config.data?.todayStr ?? todayIn(tz);

  const [basket, dispatch] = useReducer(basketReducer, emptyBasket);
  const [pages, setPages] = useState<Page[]>([]);
  // Opens as a half-height bottom sheet; anything that needs room (the keyboard,
  // results, a pushed page) lifts it to full height, as iOS does.
  const [detent, setDetent] = useState<Detent>('medium');
  const [query, setQuery] = useState('');
  const [logging, setLogging] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const scanMounted = useRef(false);
  const aiMounted = useRef(false);
  if (scanOpen) scanMounted.current = true;
  if (aiOpen) aiMounted.current = true;
  const [aiUsage, setAiUsage] = useState(config.data?.aiUsage ?? null);
  useEffect(() => setAiUsage(config.data?.aiUsage ?? null), [config.data?.aiUsage]);

  // Today needs no time (the entry falls back to the moment it is created); a
  // past day starts at a plausible morning hour. Once you touch it, it stays.
  const timeTouched = useRef(false);
  const [when, setWhen] = useState<When>({ date, time: date === todayStr ? '' : PAST_DAY_TIME });
  useEffect(() => {
    if (!open) return;
    timeTouched.current = false;
    setWhen({ date, time: date === todayStr ? '' : PAST_DAY_TIME });
  }, [open, date, todayStr]);
  const changeWhen = (next: When, touchedTime?: boolean) => {
    if (touchedTime) timeTouched.current = true;
    setWhen(!timeTouched.current && !touchedTime && next.date !== when.date ? { ...next, time: next.date === todayStr ? '' : PAST_DAY_TIME } : next);
  };

  // Everything starts over each time the sheet opens.
  useEffect(() => {
    if (open) return;
    dispatch({ type: 'clear' });
    setPages([]);
    setQuery('');
    setDetent('medium');
  }, [open]);

  const search = useFoodSearch(query);
  // Typing decides what is shown at once; the debounced `search.active` only decides when to ask the server.
  const searching = query.trim().length >= MIN_QUERY;
  const enabledMacros = config.data?.enabledMacros ?? [];
  const caloriesEnabled = config.data?.caloriesEnabled ?? true;
  const autoCalcCalories = config.data?.autoCalcCalories ?? false;

  // Each of these is an event, not a state to mirror: after a swipe back down to
  // medium, the next focus, keystroke or pushed page lifts the sheet again.
  const expand = () => setDetent('large');
  const push = (page: Page) => {
    expand();
    setPages((p) => [...p, page]);
  };
  const pop = () => setPages((p) => p.slice(0, -1));
  const pageKey = (kind: string) => `${kind}-${Date.now()}`;

  const addFood = (food: Food, grams: number) => {
    if (basket.lines.length >= 50) {
      addToast('error', t('entries.draftFull', { max: 50 }));
      return;
    }
    dispatch({
      type: 'addFood',
      line: { foodId: food.id, name: food.name, grams, caloriesPer100g: food.calories_per_100g ?? 0, macrosPer100g: food.macros_per_100g },
    });
  };

  const refresh = () => {
    for (const k of ['dashboard', 'day-entries', 'overview', 'savedFoods']) void queryClient.invalidateQueries({ queryKey: [k] });
  };

  const log = async () => {
    const plan = planLog(basket);
    setLogging(true);
    const eatenAt = when.time ? toEatenAt(when.date, when.time, tz) : undefined;
    let logged = 0;
    try {
      if (plan.components.length > 0) {
        const names = basket.lines.filter((l) => l.kind === 'food').map((l) => l.name);
        const joined = [...new Set(names)].join(', ');
        const entryName = plan.entryName ?? (joined.length <= MAX_NAME ? joined : `${joined.slice(0, MAX_NAME - 1).trimEnd()}…`);
        await createEntry({ entry_date: when.date, eaten_at: eatenAt, entry_name: entryName, components: plan.components });
        logged += 1;
        // Done: a retry after a later failure must not create it twice.
        for (const l of basket.lines) if (l.kind === 'food') dispatch({ type: 'remove', key: l.key });
      }
      for (const fav of plan.favorites) {
        const res = await trackSavedFood(fav.savedFoodId, when.date, fav.quantity);
        if (eatenAt) await setEatenAt(res.entry.id, eatenAt);
        logged += 1;
        const line = basket.lines.find((l) => l.kind === 'favorite' && l.savedFoodId === fav.savedFoodId);
        if (line) dispatch({ type: 'remove', key: line.key });
      }
      refresh();
      addToast('success', t('add.toastLogged', { count: logged }));
      onClose();
    } catch (err) {
      refresh();
      addToast('error', err instanceof Error ? err.message : t('entries.toastTrackFailed'));
    }
    setLogging(false);
  };

  const top = pages[pages.length - 1];
  const heading = (text: string) => <h3 className="pt-1 text-title3">{text}</h3>;
  const aiDisabled = !!aiUsage && aiUsage.limit > 0 && aiUsage.remaining === 0;

  const whenLabel = useMemo(() => {
    const day = when.date === todayStr ? t('dashboard.todayLabel') : when.date;
    return when.time ? `${day} · ${when.time}` : day;
  }, [when, todayStr, t]);

  const root = (
    <div className="flex flex-col gap-5 pt-1">
      <SearchField
        value={query}
        onValueChange={(v) => {
          setQuery(v);
          if (v) expand();
        }}
        placeholder={t('foodSearch.placeholder')}
        aria-label={t('foodSearch.ariaLabel')}
        data-testid="food-search-input"
        autoFocus={false}
        onFocus={expand}
        trailing={barcodeEnabled ? (
          <GlassButton
            aria-label={t('entries.scanBarcodeLabel')}
            title={t('entries.scanBarcodeLabel')}
            data-testid="food-search-scan"
            onClick={() => setScanOpen(true)}
            className="size-11"
          >
            <Barcode aria-hidden="true" className="size-5" />
          </GlassButton>
        ) : undefined}
      />
      <FoodResults search={search} onPick={(food) => push({ kind: 'grams', key: pageKey('grams'), food })} />

      {!searching && (
        <>
          <ListSection>
            <ButtonRow icon={PencilLine} iconColor="tint" title={t('add.manual')} tone="label" data-testid="add-manual" onClick={() => push({ kind: 'manual', key: pageKey('manual') })} />
            {config.data?.hasAiEnabled && (
              <ButtonRow
                icon={Sparkles}
                iconColor="purple"
                tone="label"
                disabled={aiDisabled}
                title={t('entries.estimateAiTitle')}
                subtitle={aiDisabled ? t('entries.aiLimitReachedTitle') : undefined}
                data-testid="add-photo"
                aria-label={t('entries.estimateAiAriaLabel')}
                onClick={() => setAiOpen(true)}
              />
            )}
            <ButtonRow icon={CalendarClock} iconColor="gray" tone="label" title={t('add.when')} subtitle={whenLabel} data-testid="add-when" onClick={() => push({ kind: 'when', key: pageKey('when') })} />
          </ListSection>
          <FavoritesSection dispatch={dispatch} onManage={() => { onClose(); navigate('/settings/favorites'); }} />
        </>
      )}
      {aiUsage && aiUsage.limit > 0 && !searching && config.data?.hasAiEnabled && (
        <p className="-mt-3 px-1 text-footnote text-label-2" data-testid="ai-usage"><Badge tone="gray">{aiUsage.remaining}</Badge> {t('add.aiUses')}</p>
      )}
    </div>
  );

  const stackPages: SheetPage[] = pages.map((p) => ({
    key: p.key,
    node:
      p.kind === 'grams' ? (
        <>
          {heading(t('add.howMuch'))}
          <GramsPage food={p.food} enabledMacros={enabledMacros} onAdd={(grams) => { addFood(p.food, grams); pop(); setQuery(''); }} />
        </>
      ) : p.kind === 'manual' ? (
        <>
          {heading(t('add.manual'))}
          <ManualEntryPage
            when={when}
            enabledMacros={enabledMacros}
            caloriesEnabled={caloriesEnabled}
            autoCalcCalories={autoCalcCalories}
            prefill={p.prefill}
            onDone={onClose}
          />
        </>
      ) : (
        <>
          {heading(t('add.when'))}
          <WhenPage when={when} todayStr={todayStr} onChange={changeWhen} onDone={pop} />
        </>
      ),
  }));

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('entries.addFood')}
      detents={['medium', 'large']}
      mediumRatio={0.62}
      detent={detent}
      onDetentChange={setDetent}
      hideTitle={!!top}
      data-testid="add-sheet"
      leading={top ? (
        <GlassButton aria-label={t('add.back')} data-testid="sheet-back" onClick={pop}>
          <ChevronLeft aria-hidden="true" className="size-5" strokeWidth={2.25} />
        </GlassButton>
      ) : undefined}
    >
      <SheetStack root={root} pages={stackPages} />
      {!top && <BasketBar state={basket} dispatch={dispatch} onLog={() => void log()} logging={logging} />}

      {scanMounted.current && (
        <Suspense fallback={null}>
          <BarcodeScanModal
            isOpen={scanOpen}
            onClose={() => setScanOpen(false)}
            onPick={(food, grams) => { addFood(food, grams); setScanOpen(false); }}
            pickLabel={t('add.addToBasket')}
          />
        </Suspense>
      )}
      {aiMounted.current && (
        <Suspense fallback={null}>
          <AIPhotoModal
            isOpen={aiOpen}
            onClose={() => setAiOpen(false)}
            onResult={(result) => {
              setAiUsage((u) => (u && u.limit > 0 ? { ...u, used: u.used + 1, remaining: Math.max(0, u.remaining - 1) } : u));
              setAiOpen(false);
              push({ kind: 'manual', key: pageKey('manual'), prefill: result });
            }}
            enabledMacros={[...enabledMacros]}
            providerName={config.data?.aiProviderName ?? null}
          />
        </Suspense>
      )}
    </Sheet>
  );
}
