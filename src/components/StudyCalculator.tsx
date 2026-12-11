import {
  ArrowLeftRight, Banknote, Beaker, Scale, Thermometer, BatteryCharging, Square, Gauge, Clock, Zap, HardDrive, Activity, TriangleRight,
  Binary,
  CalendarClock,
  Calculator,
  ChartSpline,
  Check,
  ChevronDown,
  Delete,
  FlaskConical,
  History,
  Menu,
  Ruler,
  Sigma,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { db } from "../database/db";
import type { Language } from "../types";

type Token = {
  type: "number" | "operator" | "function" | "paren";
  value: string;
};
const FUNCTIONS = new Set([
  "sqrt",
  "abs",
  "sin",
  "cos",
  "tan",
  "asin",
  "acos",
  "atan",
  "log",
  "ln",
  "exp",
  "floor",
  "ceil",
  "round",
]);
const PRECEDENCE: Record<string, number> = {
  "+": 1,
  "-": 1,
  "*": 2,
  "/": 2,
  "^": 3,
  "u-": 4,
};

function tokenize(
  raw: string,
  variables: Record<string, number> = {},
): Token[] {
  const source = raw
    .replace(/,/g, ".")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/π/g, "pi")
    .replace(/√\s*\(/g, "sqrt(")
    .replace(/√\s*((?:\d+(?:\.\d*)?|\.\d+))/g, "sqrt($1)")
    .replace(/\s+/g, "");
  const tokens: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const rest = source.slice(index);
    const number = rest.match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
    if (number) {
      tokens.push({ type: "number", value: number[0] });
      index += number[0].length;
      continue;
    }
    const word = rest.match(/^[a-z]+/i);
    if (word) {
      const value = word[0].toLowerCase();
      if (value === "pi")
        tokens.push({ type: "number", value: String(Math.PI) });
      else if (value === "e")
        tokens.push({ type: "number", value: String(Math.E) });
      else if (Object.hasOwn(variables, value))
        tokens.push({ type: "number", value: String(variables[value]) });
      else if (FUNCTIONS.has(value)) tokens.push({ type: "function", value });
      else throw new Error("unknown");
      index += word[0].length;
      continue;
    }
    const char = source[index];
    if ("+-*/^".includes(char)) tokens.push({ type: "operator", value: char });
    else if ("()".includes(char)) tokens.push({ type: "paren", value: char });
    else throw new Error("symbol");
    index += 1;
  }
  return tokens;
}

function toRpn(tokens: Token[]) {
  const output: Token[] = [];
  const operators: Token[] = [];
  let previous: Token | undefined;
  for (const sourceToken of tokens) {
    const token =
      sourceToken.type === "operator" &&
      sourceToken.value === "-" &&
      (!previous || previous.type === "operator" || previous.value === "(")
        ? { ...sourceToken, value: "u-" }
        : sourceToken;
    if (token.type === "number") output.push(token);
    else if (token.type === "function") operators.push(token);
    else if (token.type === "operator") {
      while (operators.length) {
        const top = operators.at(-1)!;
        if (
          top.type === "function" ||
          (top.type === "operator" &&
            ((token.value !== "^" &&
              PRECEDENCE[token.value] <= PRECEDENCE[top.value]) ||
              (token.value === "^" &&
                PRECEDENCE[token.value] < PRECEDENCE[top.value])))
        )
          output.push(operators.pop()!);
        else break;
      }
      operators.push(token);
    } else if (token.value === "(") operators.push(token);
    else {
      while (operators.length && operators.at(-1)?.value !== "(")
        output.push(operators.pop()!);
      if (operators.pop()?.value !== "(") throw new Error("paren");
      if (operators.at(-1)?.type === "function") output.push(operators.pop()!);
    }
    previous = token;
  }
  while (operators.length) {
    const token = operators.pop()!;
    if (token.type === "paren") throw new Error("paren");
    output.push(token);
  }
  return output;
}

function formatNumber(value: number) {
  if (!Number.isFinite(value)) throw new Error("math");
  const clean = Math.abs(value) < 1e-12 ? 0 : value;
  return Number(clean.toPrecision(12)).toString();
}

function calculate(expression: string, variables: Record<string, number> = {}) {
  const rpn = toRpn(tokenize(expression, variables));
  const stack: number[] = [];
  const steps: string[] = [];
  for (const token of rpn) {
    if (token.type === "number") {
      stack.push(Number(token.value));
      continue;
    }
    if (token.type === "function") {
      const value = stack.pop();
      if (value === undefined) throw new Error("args");
      const result =
        token.value === "sqrt"
          ? Math.sqrt(value)
          : token.value === "abs"
            ? Math.abs(value)
            : token.value === "sin"
              ? Math.sin((value * Math.PI) / 180)
              : token.value === "cos"
                ? Math.cos((value * Math.PI) / 180)
                : token.value === "tan"
                  ? Math.tan((value * Math.PI) / 180)
                  : token.value === "asin"
                    ? (Math.asin(value) * 180) / Math.PI
                    : token.value === "acos"
                      ? (Math.acos(value) * 180) / Math.PI
                      : token.value === "atan"
                        ? (Math.atan(value) * 180) / Math.PI
                        : token.value === "log"
                          ? Math.log10(value)
                          : token.value === "ln"
                            ? Math.log(value)
                            : token.value === "exp"
                              ? Math.exp(value)
                              : token.value === "floor"
                                ? Math.floor(value)
                                : token.value === "ceil"
                                  ? Math.ceil(value)
                                  : Math.round(value);
      steps.push(
        `${token.value}(${formatNumber(value)}) = ${formatNumber(result)}`,
      );
      stack.push(result);
      continue;
    }
    if (token.value === "u-") {
      const value = stack.pop();
      if (value === undefined) throw new Error("args");
      stack.push(-value);
      steps.push(`−(${formatNumber(value)}) = ${formatNumber(-value)}`);
      continue;
    }
    const right = stack.pop();
    const left = stack.pop();
    if (left === undefined || right === undefined) throw new Error("args");
    const result =
      token.value === "+"
        ? left + right
        : token.value === "-"
          ? left - right
          : token.value === "*"
            ? left * right
            : token.value === "/"
              ? left / right
              : left ** right;
    steps.push(
      `${formatNumber(left)} ${token.value === "*" ? "×" : token.value === "/" ? "÷" : token.value} ${formatNumber(right)} = ${formatNumber(result)}`,
    );
    stack.push(result);
  }
  if (stack.length !== 1) throw new Error("expression");
  return { result: formatNumber(stack[0]), steps };
}

function columnSolution(expression: string, result: string) {
  const match = expression
    .replace(/\s/g, "")
    .match(/^(-?\d+)\s*([+\-*])\s*(-?\d+)$/);
  if (!match) return "";
  const [, left, operator, right] = match;
  const width = Math.max(left.length, right.length + 1, result.length) + 1;
  return `${left.padStart(width)}\n${(operator === "*" ? "×" : operator) + right.padStart(width - 1)}\n${"─".repeat(width)}\n${result.padStart(width)}`;
}

const SCIENTIFIC_KEYS = [
  "sin(",
  "cos(",
  "tan(",
  "asin(",
  "acos(",
  "atan(",
  "exp(",
  "floor(",
  "ceil(",
  "round(",
];

type ConverterCategory =
  | "currency"
  | "volume"
  | "length"
  | "mass"
  | "temperature"
  | "energy"
  | "area"
  | "speed"
  | "time"
  | "power"
  | "data"
  | "pressure"
  | "angle";
type ConverterUnit = { id: string; ru: string; uk: string; factor?: number };
const CONVERTER_UNITS: Record<ConverterCategory, ConverterUnit[]> = {
  currency: [
    { id: "UAH", ru: "Украинская гривна", uk: "Українська гривня" },
    { id: "USD", ru: "Доллар США", uk: "Долар США" },
    { id: "EUR", ru: "Евро", uk: "Євро" },
    { id: "GBP", ru: "Фунт стерлингов", uk: "Фунт стерлінгів" },
    { id: "PLN", ru: "Польский злотый", uk: "Польський злотий" },
    { id: "CZK", ru: "Чешская крона", uk: "Чеська крона" },
  ],
  volume: [
    { id: "ml", ru: "Миллилитры", uk: "Мілілітри", factor: 0.000001 },
    { id: "l", ru: "Литры", uk: "Літри", factor: 0.001 },
    { id: "m3", ru: "Кубические метры", uk: "Кубічні метри", factor: 1 },
    { id: "gal", ru: "Галлоны США", uk: "Галони США", factor: 0.003785411784 },
    { id: "cup", ru: "Чашки", uk: "Чашки", factor: 0.0002365882365 },
  ],
  length: [
    { id: "mm", ru: "Миллиметры", uk: "Міліметри", factor: 0.001 },
    { id: "cm", ru: "Сантиметры", uk: "Сантиметри", factor: 0.01 },
    { id: "m", ru: "Метры", uk: "Метри", factor: 1 },
    { id: "km", ru: "Километры", uk: "Кілометри", factor: 1000 },
    { id: "in", ru: "Дюймы", uk: "Дюйми", factor: 0.0254 },
    { id: "ft", ru: "Футы", uk: "Фути", factor: 0.3048 },
  ],
  mass: [
    { id: "mg", ru: "Миллиграммы", uk: "Міліграми", factor: 0.000001 },
    { id: "g", ru: "Граммы", uk: "Грами", factor: 0.001 },
    { id: "kg", ru: "Килограммы", uk: "Кілограми", factor: 1 },
    { id: "t", ru: "Тонны", uk: "Тонни", factor: 1000 },
    { id: "lb", ru: "Фунты", uk: "Фунти", factor: 0.45359237 },
  ],
  area: [
    {
      id: "cm2",
      ru: "Квадратные сантиметры",
      uk: "Квадратні сантиметри",
      factor: 0.0001,
    },
    { id: "m2", ru: "Квадратные метры", uk: "Квадратні метри", factor: 1 },
    { id: "a", ru: "Ары", uk: "Ари", factor: 100 },
    { id: "ha", ru: "Гектары", uk: "Гектари", factor: 10000 },
    {
      id: "km2",
      ru: "Квадратные километры",
      uk: "Квадратні кілометри",
      factor: 1000000,
    },
  ],
  time: [
    { id: "s", ru: "Секунды", uk: "Секунди", factor: 1 },
    { id: "min", ru: "Минуты", uk: "Хвилини", factor: 60 },
    { id: "h", ru: "Часы", uk: "Години", factor: 3600 },
    { id: "d", ru: "Дни", uk: "Дні", factor: 86400 },
    { id: "week", ru: "Недели", uk: "Тижні", factor: 604800 },
  ],
  temperature: [
    { id: "c", ru: "Цельсий", uk: "Цельсій" },
    { id: "f", ru: "Фаренгейт", uk: "Фаренгейт" },
    { id: "k", ru: "Кельвин", uk: "Кельвін" },
  ],
  energy: [
    { id: "j", ru: "Джоули", uk: "Джоулі", factor: 1 },
    { id: "kj", ru: "Килоджоули", uk: "Кілоджоулі", factor: 1000 },
    { id: "cal", ru: "Калории", uk: "Калорії", factor: 4.184 },
    { id: "kcal", ru: "Килокалории", uk: "Кілокалорії", factor: 4184 },
    { id: "kwh", ru: "Киловатт-часы", uk: "Кіловат-години", factor: 3600000 },
  ],
  speed: [
    { id: "mps", ru: "Метры в секунду", uk: "Метри за секунду", factor: 1 },
    {
      id: "kmh",
      ru: "Километры в час",
      uk: "Кілометри за годину",
      factor: 1 / 3.6,
    },
    { id: "mph", ru: "Мили в час", uk: "Милі за годину", factor: 0.44704 },
    { id: "knot", ru: "Узлы", uk: "Вузли", factor: 0.514444 },
  ],
  power: [
    { id: "w", ru: "Ватты", uk: "Вати", factor: 1 },
    { id: "kw", ru: "Киловатты", uk: "Кіловати", factor: 1000 },
    { id: "mw", ru: "Мегаватты", uk: "Мегавати", factor: 1000000 },
    { id: "hp", ru: "Лошадиные силы", uk: "Кінські сили", factor: 745.699872 },
  ],
  data: [
    { id: "b", ru: "Байты", uk: "Байти", factor: 1 },
    { id: "kb", ru: "Килобайты", uk: "Кілобайти", factor: 1024 },
    { id: "mb", ru: "Мегабайты", uk: "Мегабайти", factor: 1048576 },
    { id: "gb", ru: "Гигабайты", uk: "Гігабайти", factor: 1073741824 },
    { id: "tb", ru: "Терабайты", uk: "Терабайти", factor: 1099511627776 },
  ],
  pressure: [
    { id: "pa", ru: "Паскали", uk: "Паскалі", factor: 1 },
    { id: "kpa", ru: "Килопаскали", uk: "Кілопаскалі", factor: 1000 },
    { id: "bar", ru: "Бары", uk: "Бари", factor: 100000 },
    { id: "atm", ru: "Атмосферы", uk: "Атмосфери", factor: 101325 },
    { id: "mmhg", ru: "Мм рт. ст.", uk: "Мм рт. ст.", factor: 133.322387415 },
  ],
  angle: [
    { id: "deg", ru: "Градусы", uk: "Градуси", factor: Math.PI / 180 },
    { id: "rad", ru: "Радианы", uk: "Радіани", factor: 1 },
    { id: "grad", ru: "Грады", uk: "Гради", factor: Math.PI / 200 },
  ],
};

function convert(
  value: number,
  category: ConverterCategory,
  from: string,
  to: string,
  currencyRates?: Record<string, number>,
) {
  if (category === "currency")
    return (value / (currencyRates?.[from] ?? 1)) * (currencyRates?.[to] ?? 1);
  if (category !== "temperature") {
    const units = CONVERTER_UNITS[category];
    return (
      (value * (units.find((unit) => unit.id === from)?.factor ?? 1)) /
      (units.find((unit) => unit.id === to)?.factor ?? 1)
    );
  }
  const celsius =
    from === "c"
      ? value
      : from === "f"
        ? ((value - 32) * 5) / 9
        : value - 273.15;
  return to === "c"
    ? celsius
    : to === "f"
      ? (celsius * 9) / 5 + 32
      : celsius + 273.15;
}

export function StudyCalculator({
  language,
  userId,
}: {
  language: Language;
  userId: string;
}) {
  const ru = language === "ru";
  const [expression, setExpression] = useState("");
  const [result, setResult] = useState("0");
  const [steps, setSteps] = useState<string[]>([]);
  const [mode, setMode] = useState<
    | "basic"
    | "detailed"
    | "scientific"
    | "graphing"
    | "programmer"
    | "date"
    | "converter"
  >("basic");
  const detailed = mode === "detailed";
  const [error, setError] = useState("");
  const [nativeEngineAvailable, setNativeEngineAvailable] = useState(false);
  const expressionRef = useRef<HTMLInputElement>(null);
  const modeMenuRef = useRef<HTMLDetailsElement>(null);
  const column = useMemo(
    () => columnSolution(expression, result),
    [expression, result],
  );
  const clear = () => {
    setExpression("");
    setResult("0");
    setSteps([]);
    setError("");
    expressionRef.current?.focus();
  };
  useEffect(() => {
    let active = true;
    void window.studyFlowDesktop?.calculator
      ?.status()
      .then((status) => {
        if (active) setNativeEngineAvailable(status.available);
      })
      .catch(() => {
        if (active) setNativeEngineAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const recordCalculatorUse = () => {
    void db.settings
      .where("userId")
      .equals(userId)
      .modify((settings) => {
        settings.calculatorUses = (settings.calculatorUses ?? 0) + 1;
      });
  };
  const solve = async () => {
    if (!expression.trim()) {
      setResult("0");
      setSteps([]);
      setError("");
      return;
    }
    try {
      const explanation = calculate(expression);
      if (nativeEngineAvailable && window.studyFlowDesktop?.calculator) {
        const native = await window.studyFlowDesktop.calculator.evaluate({
          expression,
          mode:
            mode === "scientific"
              ? "scientific"
              : mode === "programmer"
                ? "programmer"
                : "standard",
        });
        if (native.ok && native.result !== undefined) {
          setResult(native.result);
          setSteps(explanation.steps);
          setError("");
          recordCalculatorUse();
          return;
        }
      }
      setResult(explanation.result);
      setSteps(explanation.steps);
      setError("");
      recordCalculatorUse();
    } catch {
      setError(ru ? "Проверь выражение" : "Перевір вираз");
      setResult("—");
      setSteps([]);
    }
  };
  const append = (key: string) => {
    setExpression((value) => `${value}${key === "−" ? "-" : key}`);
    setError("");
    expressionRef.current?.focus();
  };
  const replaceExpression = (transform: (value: string) => string) => {
    setExpression((value) => transform(value));
    setError("");
    expressionRef.current?.focus();
  };
  const clearEntry = () =>
    replaceExpression((value) => value.replace(/(?:\d+(?:\.\d*)?|\.\d+)$/, ""));
  const wrapExpression = (prefix: string, suffix = ")") =>
    replaceExpression((value) =>
      value.trim() ? `${prefix}${value}${suffix}` : value,
    );
  const handleKeyboard = (event: ReactKeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    const isExpressionInput = target === expressionRef.current;
    if (isExpressionInput) {
      if (event.key === "Enter") {
        event.preventDefault();
        solve();
      } else if (event.key === "Escape") {
        event.preventDefault();
        clear();
      }
      return;
    }
    if (target.matches("input, textarea, select") || target.isContentEditable)
      return;
    const codeMap: Record<string, string> = {
      NumpadAdd: "+",
      NumpadSubtract: "-",
      NumpadMultiply: "×",
      NumpadDivide: "÷",
      NumpadDecimal: ".",
      NumpadEnter: "=",
      Enter: "=",
      Backspace: "backspace",
      Delete: "clear",
      Escape: "clear",
    };
    const digit = event.code.match(/^Numpad([0-9])$/)?.[1];
    const action =
      digit ??
      codeMap[event.code] ??
      (/^[0-9.+\-*/^()]$/.test(event.key) ? event.key : "");
    if (!action) return;
    event.preventDefault();
    if (action === "=") solve();
    else if (action === "backspace")
      setExpression((value) => value.slice(0, -1));
    else if (action === "clear") clear();
    else append(action === "*" ? "×" : action === "/" ? "÷" : action);
  };
  const modeInfo =
    mode === "converter"
      ? {
          icon: Ruler,
          title: ru ? "Конвертер величин" : "Конвертер величин",
          detail: ru
            ? "13 категорий, включая валюты"
            : "13 категорій, включно з валютами",
        }
      : mode === "graphing"
        ? {
            icon: ChartSpline,
            title: ru ? "Графический калькулятор" : "Графічний калькулятор",
            detail: ru
              ? "Построение функций y = f(x)"
              : "Побудова функцій y = f(x)",
          }
        : mode === "programmer"
          ? {
              icon: Binary,
              title: ru
                ? "Калькулятор программиста"
                : "Калькулятор програміста",
              detail: ru
                ? "Системы счисления и битовые операции"
                : "Системи числення та бітові операції",
            }
          : mode === "date"
            ? {
                icon: CalendarClock,
                title: ru ? "Расчёт дат" : "Розрахунок дат",
                detail: ru
                  ? "Разница и прибавление дней"
                  : "Різниця та додавання днів",
              }
            : mode === "scientific"
              ? {
                  icon: FlaskConical,
                  title: ru ? "Научный калькулятор" : "Науковий калькулятор",
                  detail: ru
                    ? "Тригонометрия, логарифмы и округление"
                    : "Тригонометрія, логарифми та округлення",
                }
              : {
                  icon: Calculator,
                  title: ru
                    ? "Многофункциональный калькулятор"
                    : "Багатофункціональний калькулятор",
                  detail: detailed
                    ? ru
                      ? "Показывает ход вычислений и решение в столбик"
                      : "Показує хід обчислень і розв’язання стовпчиком"
                    : ru
                      ? "Быстрые повседневные вычисления"
                      : "Швидкі повсякденні обчислення",
                };
  const ModeIcon = modeInfo.icon;
  const modes = [
    ["basic", Calculator, ru ? "Обычный" : "Звичайний"],
    ["detailed", Sigma, ru ? "Подробный" : "Докладний"],
    ["scientific", FlaskConical, "Scientific"],
    ["graphing", ChartSpline, "Graphing"],
    ["programmer", Binary, "Programmer"],
    ["date", CalendarClock, ru ? "Даты" : "Дати"],
    ["converter", ArrowLeftRight, ru ? "Конвертеры" : "Конвертери"],
  ] as const;
  const selectedMode = modes.find(([id]) => id === mode) ?? modes[0];
  const selectMode = (nextMode: typeof mode) => {
    setMode(nextMode);
    modeMenuRef.current?.removeAttribute("open");
  };
  const isExpressionMode =
    mode === "basic" || mode === "detailed" || mode === "scientific";
  return (
    <section className="study-calculator" onKeyDown={handleKeyboard}>
      <header>
        <div>
          <span>
            <ModeIcon size={21} />
          </span>
          <div>
            <h2>{modeInfo.title}</h2>
            <p>{modeInfo.detail}</p>
          </div>
        </div>
        <details className="calculator-mode-menu" ref={modeMenuRef}>
          <summary
            aria-label={
              ru ? "Выбрать режим калькулятора" : "Обрати режим калькулятора"
            }
          >
            <Menu size={19} />
            <span>{selectedMode[2]}</span>
            <ChevronDown size={14} />
          </summary>
          <div>
            {modes.map(([id, Icon, label]) => (
              <button
                type="button"
                className={mode === id ? "active" : ""}
                onClick={() => selectMode(id)}
                key={id}
              >
                <Icon size={17} />
                <span>{label}</span>
                {mode === id && <Check size={15} />}
              </button>
            ))}
          </div>
        </details>
      </header>
      {mode === "converter" ? (
        <Converter language={language} />
      ) : mode === "graphing" ? (
        <GraphingCalculator language={language} />
      ) : mode === "programmer" ? (
        <ProgrammerCalculator language={language} />
      ) : mode === "date" ? (
        <DateCalculator language={language} />
      ) : isExpressionMode ? (
        <div
          className={`calculator-workspace${detailed ? " is-detailed" : ""}`}
        >
          <div className="calculator-main card">
            <div className={`calculator-display${error ? " has-error" : ""}`}>
              <output className="calculator-result" aria-live="polite">
                <span>{ru ? "Ответ" : "Відповідь"}</span>
                <strong>{result}</strong>
              </output>
              <label className="calculator-expression">
                <span>{ru ? "Выражение" : "Вираз"}</span>
                <input
                  ref={expressionRef}
                  value={expression}
                  onChange={(event) => {
                    setExpression(event.target.value);
                    setError("");
                  }}
                  inputMode="decimal"
                  autoComplete="off"
                  autoFocus
                  aria-label={ru ? "Выражение" : "Вираз"}
                  placeholder="0"
                />
              </label>
              {error && <small>{error}</small>}
            </div>
            {mode === "scientific" && (
              <div className="scientific-keypad">
                {SCIENTIFIC_KEYS.map((key) => (
                  <button onClick={() => append(key)} key={key}>
                    {key.replace("(", "")}
                  </button>
                ))}
              </div>
            )}
            <div className="calculator-keypad calculator-standard-keypad">
              <button
                className="utility"
                onClick={() => wrapExpression("(", ")/100")}
              >
                %
              </button>
              <button className="utility" onClick={clearEntry}>
                CE
              </button>
              <button className="utility" onClick={clear}>
                C
              </button>
              <button
                className="utility"
                aria-label={ru ? "Удалить символ" : "Видалити символ"}
                onClick={() => replaceExpression((value) => value.slice(0, -1))}
              >
                <Delete size={17} />
              </button>
              <button
                className="utility"
                onClick={() =>
                  replaceExpression((value) =>
                    value.trim() ? `1/(${value})` : "1/(",
                  )
                }
              >
                ¹/x
              </button>
              <button
                className="utility"
                onClick={() =>
                  replaceExpression((value) =>
                    value.trim() ? `(${value})^2` : "(",
                  )
                }
              >
                x²
              </button>
              <button
                className="utility"
                onClick={() =>
                  replaceExpression((value) =>
                    value.trim() ? `sqrt(${value})` : "sqrt(",
                  )
                }
              >
                ²√x
              </button>
              <button className="operator" onClick={() => append("÷")}>
                ÷
              </button>
              {["7", "8", "9"].map((key) => (
                <button onClick={() => append(key)} key={key}>
                  {key}
                </button>
              ))}
              <button className="operator" onClick={() => append("×")}>
                ×
              </button>
              {["4", "5", "6"].map((key) => (
                <button onClick={() => append(key)} key={key}>
                  {key}
                </button>
              ))}
              <button className="operator" onClick={() => append("−")}>
                −
              </button>
              {["1", "2", "3"].map((key) => (
                <button onClick={() => append(key)} key={key}>
                  {key}
                </button>
              ))}
              <button className="operator" onClick={() => append("+")}>
                +
              </button>
              <button
                onClick={() =>
                  replaceExpression((value) =>
                    value.trim() ? `-(${value})` : "-",
                  )
                }
              >
                ⁺/₋
              </button>
              <button onClick={() => append("0")}>0</button>
              <button onClick={() => append(".")}>{ru ? "," : "."}</button>
              <button
                type="button"
                className="equals"
                aria-label={ru ? "Вычислить" : "Обчислити"}
                onClick={solve}
              >
                <span>=</span>
              </button>
            </div>
          </div>
          {detailed && (
            <aside className="calculator-solution card">
              <div className="section-kicker">
                <History size={15} />
                {ru ? "Подробное решение" : "Докладне рішення"}
              </div>
              {steps.length ? (
                <ol>
                  {steps.map((step, index) => (
                    <li key={`${step}-${index}`}>
                      <span>{index + 1}</span>
                      <code>{step}</code>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>
                  {ru
                    ? "Введите выражение и нажмите равно — здесь появятся шаги."
                    : "Введи вираз і натисни дорівнює — тут з’являться кроки."}
                </p>
              )}
              {column && (
                <div className="column-solution">
                  <small>{ru ? "В столбик" : "Стовпчиком"}</small>
                  <pre>{column}</pre>
                </div>
              )}
            </aside>
          )}
        </div>
      ) : null}
    </section>
  );
}

function Converter({ language }: { language: Language }) {
  const ru = language === "ru";
  const [category, setCategory] = useState<ConverterCategory>("length");
  const [from, setFrom] = useState("m");
  const [to, setTo] = useState("cm");
  const [value, setValue] = useState("1");
  const [currencyRates, setCurrencyRates] = useState<Record<string, number>>({
    EUR: 1,
    USD: 1.17,
    UAH: 48.2,
    GBP: 0.87,
    PLN: 4.28,
    CZK: 24.5,
  });
  const [ratesOnline, setRatesOnline] = useState(false);
  useEffect(() => {
    let active = true;
    fetch("https://api.frankfurter.app/latest?from=EUR&to=USD,UAH,GBP,PLN,CZK")
      .then((response) =>
        response.ok
          ? (response.json() as Promise<{ rates?: Record<string, number> }>)
          : Promise.reject(),
      )
      .then((data) => {
        if (active && data.rates) {
          setCurrencyRates({ EUR: 1, ...data.rates });
          setRatesOnline(true);
        }
      })
      .catch(() => setRatesOnline(false));
    return () => {
      active = false;
    };
  }, []);
  const units = CONVERTER_UNITS[category];
  const result = useMemo(() => {
    const number = Number(value.replace(",", "."));
    return Number.isFinite(number)
      ? formatNumber(convert(number, category, from, to, currencyRates))
      : "—";
  }, [category, currencyRates, from, to, value]);
  const changeCategory = (next: ConverterCategory) => {
    const nextUnits = CONVERTER_UNITS[next];
    setCategory(next);
    setFrom(nextUnits[0].id);
    setTo(nextUnits[1]?.id ?? nextUnits[0].id);
  };
  const categories: Array<[ConverterCategory, string, typeof Ruler]> = [
    ["currency", ru ? "Валюта" : "Валюта", Banknote],
    ["volume", ru ? "Объём" : "Об’єм", Beaker],
    ["length", ru ? "Длина" : "Довжина", Ruler],
    ["mass", ru ? "Вес и масса" : "Вага й маса", Scale],
    ["temperature", ru ? "Температура" : "Температура", Thermometer],
    ["energy", ru ? "Энергия" : "Енергія", BatteryCharging],
    ["area", ru ? "Площадь" : "Площа", Square],
    ["speed", ru ? "Скорость" : "Швидкість", Gauge],
    ["time", ru ? "Время" : "Час", Clock],
    ["power", ru ? "Мощность" : "Потужність", Zap],
    ["data", ru ? "Данные" : "Дані", HardDrive],
    ["pressure", ru ? "Давление" : "Тиск", Activity],
    ["angle", ru ? "Угол" : "Кут", TriangleRight],
  ];
  return (
    <div className="converter-workspace card">
      <div className="converter-categories">
        {categories.map(([id, label, Icon]) => (
          <button
            className={category === id ? "active" : ""}
            aria-pressed={category === id}
            onClick={() => changeCategory(id)}
            key={id}
          >
            <Icon size={18} aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      <div className="converter-body">
        <div className="converter-fields">
          <label>
            <span>{ru ? "Из" : "З"}</span>
            <input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              inputMode="decimal"
            />
            <select
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            >
              {units.map((unit) => (
                <option value={unit.id} key={unit.id}>
                  {ru ? unit.ru : unit.uk} ({unit.id})
                </option>
              ))}
            </select>
          </label>
          <button
            className="converter-swap"
            onClick={() => {
              setFrom(to);
              setTo(from);
            }}
            aria-label={
              ru ? "Поменять единицы местами" : "Поміняти одиниці місцями"
            }
          >
            <ArrowLeftRight />
          </button>
          <label>
            <span>{ru ? "В" : "У"}</span>
            <output>{result}</output>
            <select value={to} onChange={(event) => setTo(event.target.value)}>
              {units.map((unit) => (
                <option value={unit.id} key={unit.id}>
                  {ru ? unit.ru : unit.uk} ({unit.id})
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>
          {value || "0"} {from} ={" "}
          <strong>
            {result} {to}
          </strong>
        </p>
        {category === "currency" && (
          <small
            className={`currency-rate-status ${ratesOnline ? "online" : "offline"}`}
          >
            {ratesOnline
              ? ru
                ? "Актуальный интернет-курс"
                : "Актуальний інтернет-курс"
              : ru
                ? "Офлайн-курс — подключитесь к интернету для обновления"
                : "Офлайн-курс — підключіться до інтернету для оновлення"}
          </small>
        )}
      </div>
    </div>
  );
}

function GraphingCalculator({ language }: { language: Language }) {
  const ru = language === "ru";
  const [expression, setExpression] = useState("sin(x)");
  const [range, setRange] = useState(10);
  const points = useMemo(() => {
    const values: string[] = [];
    for (let index = 0; index <= 240; index += 1) {
      const x = -range + (index / 240) * range * 2;
      try {
        const y = Number(calculate(expression, { x }).result);
        if (!Number.isFinite(y) || Math.abs(y) > range * 20) continue;
        const px = (index / 240) * 720;
        const py = 180 - (y / range) * 170;
        values.push(
          `${values.length ? "L" : "M"}${px.toFixed(2)},${py.toFixed(2)}`,
        );
      } catch {
        /* Invalid samples are skipped. */
      }
    }
    return values.join(" ");
  }, [expression, range]);
  return (
    <div className="graphing-calculator card">
      <div className="graphing-toolbar">
        <label>
          <span>y =</span>
          <input
            value={expression}
            onChange={(event) => setExpression(event.target.value)}
            placeholder="sin(x) + x^2"
          />
        </label>
        <label>
          <span>{ru ? "Масштаб" : "Масштаб"}</span>
          <select
            value={range}
            onChange={(event) => setRange(Number(event.target.value))}
          >
            <option value="5">±5</option>
            <option value="10">±10</option>
            <option value="25">±25</option>
            <option value="50">±50</option>
          </select>
        </label>
      </div>
      <svg
        className="graphing-canvas"
        viewBox="0 0 720 360"
        role="img"
        aria-label={ru ? "График функции" : "Графік функції"}
      >
        <defs>
          <pattern
            id="calculator-grid"
            width="36"
            height="36"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 36 0 L 0 0 0 36"
              fill="none"
              stroke="currentColor"
              strokeOpacity=".12"
            />
          </pattern>
        </defs>
        <rect width="720" height="360" fill="url(#calculator-grid)" />
        <path className="graph-axis" d="M0 180H720M360 0V360" />
        <path className="graph-line" d={points} />
      </svg>
      <p>
        {points
          ? ru
            ? "График обновляется сразу при изменении функции или масштаба."
            : "Графік оновлюється одразу після зміни функції або масштабу."
          : ru
            ? "Не удалось построить выражение."
            : "Не вдалося побудувати вираз."}
      </p>
    </div>
  );
}

function ProgrammerCalculator({ language }: { language: Language }) {
  const ru = language === "ru";
  const [base, setBase] = useState(10);
  const [raw, setRaw] = useState("42");
  const [operand, setOperand] = useState("1");
  const validForBase = (input: string, radix: number) => {
    const clean = input.trim();
    if (!clean) return true;
    const pattern =
      radix === 2
        ? /^[01]+$/
        : radix === 8
          ? /^[0-7]+$/
          : radix === 10
            ? /^\d+$/
            : /^[0-9A-F]+$/i;
    return pattern.test(clean);
  };
  const rawValid = validForBase(raw, base);
  const operandValid = validForBase(operand, base);
  const parsed = rawValid ? Number.parseInt(raw || "0", base) : Number.NaN;
  const right = operandValid
    ? Number.parseInt(operand || "0", base)
    : Number.NaN;
  const value = Number.isFinite(parsed) ? parsed : 0;
  const apply = (
    operation: "and" | "or" | "xor" | "not" | "left" | "right",
  ) => {
    if (!rawValid || (operation !== "not" && !operandValid)) return;
    const next =
      operation === "and"
        ? value & right
        : operation === "or"
          ? value | right
          : operation === "xor"
            ? value ^ right
            : operation === "not"
              ? ~value
              : operation === "left"
                ? value << right
                : value >> right;
    setRaw((next >>> 0).toString(base).toUpperCase());
  };
  return (
    <div className="programmer-calculator card">
      <div className="programmer-base-tabs">
        {[
          [16, "HEX"],
          [10, "DEC"],
          [8, "OCT"],
          [2, "BIN"],
        ].map(([id, label]) => (
          <button
            className={base === id ? "active" : ""}
            onClick={() => {
              if (!rawValid) return;
              const number = Number.parseInt(raw || "0", base);
              setBase(Number(id));
              setRaw(
                (Number.isFinite(number) ? number : 0)
                  .toString(Number(id))
                  .toUpperCase(),
              );
            }}
            key={id}
          >
            {label}
          </button>
        ))}
      </div>
      <label className={`programmer-input${rawValid ? "" : " has-error"}`}>
        <span>{ru ? "Число" : "Число"}</span>
        <input
          value={raw}
          onChange={(event) => setRaw(event.target.value.toUpperCase())}
          aria-invalid={!rawValid}
        />
        {!rawValid && (
          <small>
            {ru
              ? `Недопустимая цифра для ${base === 2 ? "BIN" : base === 8 ? "OCT" : base === 16 ? "HEX" : "DEC"}`
              : `Недопустима цифра для ${base === 2 ? "BIN" : base === 8 ? "OCT" : base === 16 ? "HEX" : "DEC"}`}
          </small>
        )}
      </label>
      <div className="programmer-results">
        {[
          ["HEX", 16],
          ["DEC", 10],
          ["OCT", 8],
          ["BIN", 2],
        ].map(([label, radix]) => (
          <div key={label}>
            <span>{label}</span>
            <code>
              {rawValid
                ? (value >>> 0).toString(Number(radix)).toUpperCase()
                : "—"}
            </code>
          </div>
        ))}
      </div>
      <div className="programmer-operations">
        <label className={operandValid ? "" : "has-error"}>
          <span>{ru ? "Второе число / сдвиг" : "Друге число / зсув"}</span>
          <input
            value={operand}
            onChange={(event) => setOperand(event.target.value.toUpperCase())}
            aria-invalid={!operandValid}
          />
          {!operandValid && (
            <small>{ru ? "Проверьте цифры" : "Перевірте цифри"}</small>
          )}
        </label>
        <div>
          {(["and", "or", "xor", "not", "left", "right"] as const).map(
            (operation) => (
              <button
                disabled={!rawValid || (operation !== "not" && !operandValid)}
                onClick={() => apply(operation)}
                key={operation}
              >
                {operation === "left"
                  ? "<<"
                  : operation === "right"
                    ? ">>"
                    : operation.toUpperCase()}
              </button>
            ),
          )}
        </div>
      </div>
    </div>
  );
}

function DateCalculator({ language }: { language: Language }) {
  const ru = language === "ru";
  const today = new Date().toISOString().slice(0, 10);
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [amount, setAmount] = useState(0);
  const validStart = /^\d{4}-\d{2}-\d{2}$/.test(start);
  const validEnd = /^\d{4}-\d{2}-\d{2}$/.test(end);
  const difference =
    validStart && validEnd
      ? Math.round(
          Math.abs(
            new Date(`${end}T12:00:00`).getTime() -
              new Date(`${start}T12:00:00`).getTime(),
          ) / 86400000,
        )
      : undefined;
  const differenceDetails = useMemo(() => {
    if (difference === undefined) return undefined;
    const first = new Date(`${start}T12:00:00`);
    const second = new Date(`${end}T12:00:00`);
    const from = first <= second ? first : second;
    const to = first <= second ? second : first;
    let years = to.getFullYear() - from.getFullYear();
    let months = to.getMonth() - from.getMonth();
    let days = to.getDate() - from.getDate();
    if (days < 0) { months -= 1; days += new Date(to.getFullYear(), to.getMonth(), 0).getDate(); }
    if (months < 0) { years -= 1; months += 12; }
    return { years, months, days, totalMonths: Math.floor(difference / 30.436875), weeks: Math.floor(difference / 7), remainingDays: difference % 7, hours: difference * 24, minutes: difference * 1440 };
  }, [difference, end, start]);
  const shifted = useMemo(() => {
    if (!validStart) return undefined;
    const date = new Date(`${start}T12:00:00`);
    date.setDate(date.getDate() + (Number.isFinite(amount) ? amount : 0));
    return Number.isNaN(date.getTime()) ? undefined : date;
  }, [amount, start, validStart]);
  const locale =
    language === "uk" ? "uk-UA" : language === "ru" ? "ru-RU" : "en-GB";
  return (
    <div className="date-calculator card">
      <section>
        <h3>{ru ? "Разница между датами" : "Різниця між датами"}</h3>
        <div className="date-fields">
          <label>
            <span>{ru ? "Начало" : "Початок"}</span>
            <input
              type="date"
              value={start}
              onChange={(event) => setStart(event.target.value)}
            />
          </label>
          <label>
            <span>{ru ? "Окончание" : "Завершення"}</span>
            <input
              type="date"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
            />
          </label>
        </div>
        <output>
          <strong>{difference ?? "—"}</strong>
          <span>
            {difference === undefined
              ? ru
                ? "выберите обе даты"
                : "оберіть обидві дати"
              : ru
                ? "дней"
                : "днів"}
          </span>
        </output>
        {differenceDetails && <div className="date-difference-details" aria-live="polite">
          <span><b>{differenceDetails.weeks}</b>{ru ? "недель" : "тижнів"}{differenceDetails.remainingDays ? ` + ${differenceDetails.remainingDays} ${ru ? "дн." : "дн."}` : ""}</span>
          <span><b>{differenceDetails.totalMonths}</b>{ru ? "полных месяцев" : "повних місяців"}</span>
          <span><b>{differenceDetails.hours.toLocaleString(locale)}</b>{ru ? "часов" : "годин"}</span>
          <span><b>{differenceDetails.minutes.toLocaleString(locale)}</b>{ru ? "минут" : "хвилин"}</span>
          <p>{differenceDetails.years ? `${differenceDetails.years} ${ru ? "г. " : "р. "}` : ""}{differenceDetails.months ? `${differenceDetails.months} ${ru ? "мес. " : "міс. "}` : ""}{differenceDetails.days} {ru ? "дн." : "дн."}</p>
        </div>}
      </section>
      <section>
        <h3>{ru ? "Прибавить или вычесть дни" : "Додати або відняти дні"}</h3>
        <label>
          <span>{ru ? "Количество дней" : "Кількість днів"}</span>
          <input
            type="number"
            value={amount}
            onChange={(event) =>
              setAmount(
                event.target.value === "" ? 0 : Number(event.target.value),
              )
            }
          />
        </label>
        <output>
          <strong>
            {shifted
              ? new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(
                  shifted,
                )
              : "—"}
          </strong>
          <span>
            {amount >= 0 ? `+${amount}` : amount} {ru ? "дн." : "дн."}
          </span>
        </output>
      </section>
    </div>
  );
}
