import WithSettings from './WithSettings';
import MacroSettings from './MacroSettings';

/** Nutrition goals: the calorie goal and the macros that are tracked (the existing form, as its own page). */
export default function NutritionPage() {
  return <WithSettings>{(data, refresh) => <MacroSettings user={data.user} onSave={refresh} />}</WithSettings>;
}
