'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { DAY_LABELS, MEAL_TYPE_LABELS, type CateringStats, type DietaryEntryView, type MealSchedule } from '@growthplug-care/shared-types';
import { DataTable, KpiCard, ListToolbar, PageHeader, Paginator, SelectField, StatusBadge, usePaginatedList } from '@growthplug-care/shared-ui';
import { AllergenChips, TagChips } from '../../../components/catering/AllergenChips';
import { CateringTabs } from '../../../components/catering/CateringTabs';
import { FLUID_OPTIONS, TEXTURE_OPTIONS } from '../../../constants/catering';
import { services } from '../../../lib/api';
import { messageOf } from '../../../lib/validation';
import { useCareHomeStore } from '../../../store/care-home.store';

const optionLabel = (options: Array<{ value: string; label: string }>, value: string | null) => options.find((option) => option.value === value)?.label ?? null;

export default function CateringBoardPage() {
  const router = useRouter();
  const homes = useCareHomeStore((state) => state.homes);
  const contextHomeId = useCareHomeStore((state) => state.careHomeId);
  const [chosenHomeId, setChosenHomeId] = useState('');
  const homeId = contextHomeId || chosenHomeId || (homes.length === 1 ? homes[0].id : '');
  const [stats, setStats] = useState<CateringStats | null>(null);
  const [schedule, setSchedule] = useState<MealSchedule | null>(null);
  const [problem, setProblem] = useState('');
  const [dayIndex, setDayIndex] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({ search: '', specialOnly: 'true' });
  const filters = useMemo(() => ({ ...values, ...(homeId ? { careHomeId: homeId } : {}) }), [values, homeId]);
  const dietary = usePaginatedList<DietaryEntryView>((query) => services.catering.dietary(query), filters);

  useEffect(() => {
    services.catering.stats().then(setStats).catch(() => undefined);
  }, []);
  useEffect(() => {
    setSchedule(null);
    setProblem('');
    if (!homeId) return;
    services.catering.schedule({ careHomeId: homeId }).then(setSchedule).catch((error) => setProblem(messageOf(error)));
  }, [homeId]);

  const day = schedule?.days[dayIndex];
  const counts = schedule?.dietCounts;

  return (
    <>
      <PageHeader title="Catering" subtitle="Today’s meals, who needs a special diet and what to watch for." />
      <CateringTabs />
      {stats ? (
        <div className="grid kpis" style={{ marginBottom: '1rem' }}>
          <KpiCard label="Special diets" value={stats.specialDiets} detail="residents" />
          <KpiCard label="Allergen clashes today" value={stats.allergenConflicts} tone={stats.allergenConflicts ? 'r' : 'g'} detail="resident and dish pairs" />
          <KpiCard label="Failed checks this week" value={stats.failedChecksThisWeek} tone={stats.failedChecksThisWeek ? 'a' : 'g'} href="/catering/kitchen-checks/?passed=false" />
          <KpiCard label="Homes missing checks today" value={stats.missingChecksToday} tone={stats.missingChecksToday ? 'a' : 'g'} href="/catering/kitchen-checks/" />
          <KpiCard label="Menus published" value={stats.menusPublished} href="/catering/menus/?status=PUBLISHED" />
        </div>
      ) : null}
      {!contextHomeId && homes.length > 1 ? (
        <div style={{ maxWidth: 360 }}><SelectField label="Which home" value={chosenHomeId} onChange={setChosenHomeId} options={homes.map((home) => ({ value: home.id, label: home.name }))} placeholder="Choose a home" /></div>
      ) : null}
      {!homeId ? <div className="card empty"><strong>Choose a care home</strong><p>The meal board shows one home at a time.</p></div> : null}
      {problem ? <div className="alert r" role="alert">{problem}</div> : null}

      {schedule ? (
        <div className="grid two" style={{ alignItems: 'start' }}>
          <div className="stack">
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Meals</h3>
              {schedule.menuName ? <p className="muted small-text" style={{ marginTop: 0 }}>From the menu “{schedule.menuName}”.</p> : <div className="alert a" role="status" style={{ marginBottom: '1rem' }}>There is no published menu for this home today. <Link href="/catering/menus/">Go to menus</Link></div>}
              <nav className="tabs" aria-label="Day">
                {schedule.days.map((entry, index) => <button key={entry.date} type="button" className={index === dayIndex ? 'on' : undefined} aria-current={index === dayIndex ? 'true' : undefined} onClick={() => setDayIndex(index)}>{index === 0 ? 'Today' : DAY_LABELS[entry.dayOfWeek - 1].slice(0, 3)}</button>)}
              </nav>
              {day?.meals.length ? (
                <div className="stack" style={{ gap: '.8rem' }}>
                  {day.meals.map((meal) => (
                    <section key={meal.mealType} aria-label={MEAL_TYPE_LABELS[meal.mealType]}>
                      <div className="row" style={{ justifyContent: 'space-between', gap: '.5rem' }}>
                        <h4 style={{ margin: 0 }}>{MEAL_TYPE_LABELS[meal.mealType]}</h4>
                        {meal.conflictResidents ? <StatusBadge tone="r">{meal.conflictResidents} resident{meal.conflictResidents === 1 ? '' : 's'} cannot have every dish</StatusBadge> : <StatusBadge tone="g">No clashes</StatusBadge>}
                      </div>
                      <ul style={{ margin: '.4rem 0 0', paddingLeft: '1.1rem' }}>
                        {meal.items.map((item) => (
                          <li key={item.id} style={{ marginBottom: '.4rem' }}>
                            <strong>{item.name}</strong>
                            <div className="stack" style={{ gap: '.25rem', marginTop: '.2rem' }}><AllergenChips allergens={item.allergens} empty="No allergens declared" /><TagChips tags={item.dietaryTags} /></div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              ) : <p className="muted">Nothing planned for this day.</p>}
            </div>
          </div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Special diets in the home</h3>
            {counts ? (
              <dl className="grid auto" style={{ gap: '.6rem', margin: '0 0 1rem' }}>
                {[['Residents', counts.residents], ['Special diets', counts.specialDiets], ['Allergies', counts.withAllergens], ['Modified texture', counts.modifiedTexture], ['Thickened drinks', counts.thickenedFluids], ['Vegetarian', counts.vegetarian], ['Halal', counts.halal]].map(([label, value]) => (
                  <div key={label as string}><dt className="muted small-text">{label}</dt><dd style={{ margin: 0, fontWeight: 700, fontSize: '1.2rem' }}>{value}</dd></div>
                ))}
              </dl>
            ) : null}
          </div>
        </div>
      ) : null}

      {homeId ? (
        <div className="card flush" style={{ marginTop: '1rem' }}>
          <div style={{ padding: '1rem 1rem 0' }}><h3 style={{ margin: 0 }}>Residents’ diets</h3><p className="muted small-text">First name and initial only. Select a row to see or change the diet.</p></div>
          <ListToolbar values={values} onChange={setValues} searchPlaceholder="Search by name or room…" filters={[{ key: 'specialOnly', label: 'residents', options: [{ value: 'true', label: 'Special diets only' }] }, { key: 'missingProfile', label: 'profiles', options: [{ value: 'true', label: 'Missing a diet profile' }] }]} />
          {dietary.error ? <div className="alert r" role="alert" style={{ margin: '1rem' }}>{dietary.error}</div> : null}
          <DataTable
            loading={dietary.loading}
            rows={dietary.rows}
            rowKey={(row) => row.residentId}
            onRowClick={(row) => router.push(`/catering/dietary/detail/?id=${row.residentId}`)}
            emptyTitle="No residents to show"
            emptyHint="Change the filters to see everyone."
            columns={[
              { key: 'name', header: 'Resident', render: (row) => <><div className="cell-title">{row.name}</div><div className="cell-sub">{row.room ?? 'No room'}{homes.length > 1 && !contextHomeId ? ` · ${row.careHomeName}` : ''}</div></> },
              { key: 'allergens', header: 'Allergies', render: (row) => <AllergenChips allergens={row.profile?.allergens ?? []} empty={row.hasProfile ? 'None' : 'No diet profile yet'} /> },
              { key: 'texture', header: 'Texture and drinks', render: (row) => <>{optionLabel(TEXTURE_OPTIONS, row.profile?.textureLevel ?? null) ?? <span className="muted">Not set</span>}<div className="cell-sub">{optionLabel(FLUID_OPTIONS, row.profile?.fluidLevel ?? null) ?? ''}</div></> },
              { key: 'diet', header: 'Diet', render: (row) => <span className="row" style={{ gap: '.3rem', flexWrap: 'wrap' }}>{row.profile?.dietType && row.profile.dietType !== 'Standard' ? <StatusBadge tone="b">{row.profile.dietType}</StatusBadge> : null}{row.profile?.isVegetarian ? <StatusBadge tone="g">Vegetarian</StatusBadge> : null}{row.profile?.isHalal ? <StatusBadge tone="g">Halal</StatusBadge> : null}</span> },
            ]}
          />
          <Paginator page={dietary.page} totalPages={dietary.totalPages} totalItems={dietary.totalItems} limit={dietary.meta?.limit} onPageChange={dietary.setPage} />
        </div>
      ) : null}
    </>
  );
}
