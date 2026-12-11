import type { GradeEntry, GradeKind, Language } from "../types";

export const GRADE_KINDS: Array<{ kind: GradeKind; weight: 1 | 2 | 3 | 4 }> = [
  { kind: "regular", weight: 1 },
  { kind: "homework", weight: 1 },
  { kind: "classwork", weight: 1 },
  { kind: "quiz", weight: 2 },
  { kind: "test", weight: 2 },
  { kind: "control", weight: 3 },
  { kind: "semester", weight: 4 },
  { kind: "annual", weight: 4 },
];

const LABELS: Record<GradeKind, Record<Language, string>> = {
  regular: { ru: "Обычная", uk: "Звичайна", en: "Regular", de: "Normal", es: "Normal" },
  homework: { ru: "Домашняя работа", uk: "Домашня робота", en: "Homework", de: "Hausaufgabe", es: "Tarea" },
  classwork: { ru: "Работа на уроке", uk: "Робота на уроці", en: "Classwork", de: "Klassenarbeit", es: "Trabajo en clase" },
  quiz: { ru: "Самостоятельная", uk: "Самостійна", en: "Quiz", de: "Quiz", es: "Prueba corta" },
  test: { ru: "Тест", uk: "Тест", en: "Test", de: "Test", es: "Prueba" },
  control: { ru: "Контрольная", uk: "Контрольна", en: "Control work", de: "Kontrollarbeit", es: "Examen" },
  semester: { ru: "Семестровая", uk: "Семестрова", en: "Semester", de: "Semester", es: "Semestral" },
  annual: { ru: "Годовая", uk: "Річна", en: "Annual", de: "Jahresnote", es: "Anual" },
};

export function gradeKindLabel(kind: GradeKind | undefined, language: Language) {
  return LABELS[kind ?? "regular"][language] ?? LABELS[kind ?? "regular"].en;
}

export function defaultGradeWeight(kind: GradeKind | undefined): 1 | 2 | 3 | 4 {
  return GRADE_KINDS.find((item) => item.kind === (kind ?? "regular"))?.weight ?? 1;
}

export function weightedGradeAverage(entries: GradeEntry[]) {
  if (!entries.length) return 0;
  const totals = entries.reduce(
    (result, entry) => {
      const weight = entry.weight ?? defaultGradeWeight(entry.kind);
      result.value += entry.value * weight;
      result.weight += weight;
      return result;
    },
    { value: 0, weight: 0 },
  );
  return totals.weight ? totals.value / totals.weight : 0;
}

export function completedSchoolYearRange(now = new Date()) {
  const endYear = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  return {
    label: `${endYear - 1}/${endYear}`,
    start: `${endYear - 1}-09-01`,
    end: `${endYear}-05-31`,
  };
}
