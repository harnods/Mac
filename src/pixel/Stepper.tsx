import { Check } from './icons';

export type StepState = 'active' | 'inactive' | 'completed';

export interface StepperStep {
  label?: string | number;
  title?: string;
  state?: StepState;
}

export interface StepperProps {
  /** A plain step count, or a list with custom labels/titles/states. */
  steps: number | StepperStep[];
  /** 1-based active step, used when a step's own `state` is omitted. 0 = none active. */
  activeStep?: number;
}

interface NormalizedStep {
  index: number;
  label: string | number;
  title: string;
  state: StepState;
}

function deriveState(index: number, activeStep: number): StepState {
  if (activeStep < 1) return 'inactive';
  if (index + 1 < activeStep) return 'completed';
  if (index + 1 === activeStep) return 'active';
  return 'inactive';
}

/**
 * React port of pixel3-erp's custom `Stepper` (not a core Pixel 3 component
 * — `get-component("MpStepper")` 404s; this is an ERP-app-level pattern
 * built from `MpIcon`/`MpText` primitives, ported from
 * `pixel3-erp/src/components/stepper/index.vue`). A circle per step (number,
 * or a check once completed) joined by connector lines. Real generated
 * `--mp-colors-*` tokens throughout (`pixel-library.css`).
 */
export function Stepper({ steps, activeStep = 1 }: StepperProps) {
  const source: StepperStep[] =
    typeof steps === 'number' ? Array.from({ length: Math.max(0, steps) }, () => ({})) : steps;

  const normalized: NormalizedStep[] = source.map((step, index) => ({
    index,
    label: step.label ?? index + 1,
    title: step.title ?? '',
    state: step.state ?? deriveState(index, activeStep),
  }));

  return (
    <div className="pxl-stepper" role="list">
      {normalized.map((step) => (
        <div
          key={step.index}
          className="pxl-stepper__step"
          role="listitem"
          aria-current={step.state === 'active' ? 'step' : undefined}
        >
          <div className="pxl-stepper__row">
            <div className={`pxl-stepper__circle pxl-stepper__circle--${step.state}`}>
              {step.state === 'completed' ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <span>{step.label}</span>
              )}
            </div>
            {step.index < normalized.length - 1 && (
              <div
                className={`pxl-stepper__connector${step.state === 'completed' ? ' pxl-stepper__connector--completed' : ''}`}
                aria-hidden="true"
              />
            )}
          </div>
          {step.title && (
            <span className={`pxl-stepper__title pxl-stepper__title--${step.state}`}>
              {step.title}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
